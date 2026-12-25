"""Lookups against independent public sources. Links found in an offer are never opened."""
import difflib
import ipaddress
import re
import socket
from datetime import datetime, timezone
from functools import lru_cache
from urllib.parse import urljoin, urlparse

import dns.exception
import dns.resolver
import httpx

from .extract import base_domain, host_of

UA = {"User-Agent": "HireProof/0.1 (student safety project)"}
_http = httpx.Client(headers=UA, timeout=12)  # shared, see llm.py
SUFFIX = r"\b(?:private|pvt|limited|ltd|llp|inc|corp|corporation|company|co|technologies|technology|solutions|india|careers?|hr)\b\.?"
FILLER = {"careers", "career", "jobs", "job", "hr", "hiring", "recruitment", "recruit", "india", "in", "internship",
          "internships", "intern", "offer", "offers", "team", "online", "official", "global", "work", "portal", "join"}


class Unavailable(Exception):
    """The source could not be reached or gave no usable answer."""


def norm_name(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", s.lower().replace("&", " and ")).strip()


def core_name(s: str) -> str:
    return re.sub(r"\s+", " ", re.sub(SUFFIX, " ", norm_name(s))).strip() or norm_name(s)


def _get_json(url: str, **params) -> dict:
    try:
        r = _http.get(url, params=params or None, follow_redirects=True)
        if r.status_code == 404:
            raise Unavailable("not found")
        r.raise_for_status()
        return r.json()
    except (httpx.HTTPError, ValueError) as e:
        raise Unavailable(type(e).__name__) from e


@lru_cache(maxsize=512)
def official_site(company: str) -> dict | None:
    """Official website from Wikidata. Only a real name match counts; a near miss returns None."""
    api = "https://www.wikidata.org/w/api.php"
    hits: list[dict] = []
    for q in dict.fromkeys((company, core_name(company))):
        hits += _get_json(api, action="wbsearchentities", search=q, language="en", format="json", limit=5).get("search", [])
    want = {norm_name(company), core_name(company)}
    ids = list(dict.fromkeys(h["id"] for h in hits
                             if {norm_name(h.get("label", "")), core_name(h.get("label", "")),
                                 norm_name(h.get("match", {}).get("text", ""))} & want))[:5]
    if not ids:
        return None
    ents = _get_json(api, action="wbgetentities", ids="|".join(ids), props="claims|labels", languages="en", format="json")["entities"]
    for i in ids:
        sites = [c for c in ents.get(i, {}).get("claims", {}).get("P856", []) if c.get("rank") != "deprecated"]
        urls = [c["mainsnak"]["datavalue"]["value"] for c in sites if c["mainsnak"].get("datavalue")]
        if urls:
            return {"name": ents[i].get("labels", {}).get("en", {}).get("value", company), "url": urls[0],
                    "domains": list(dict.fromkeys(base_domain(host_of(u)) for u in urls)),
                    "source": f"https://www.wikidata.org/wiki/{i}"}
    return None


@lru_cache(maxsize=512)
def domain_age(domain: str) -> dict:
    url = f"https://rdap.org/domain/{domain}"
    for e in _get_json(url).get("events", []):
        if e.get("eventAction") == "registration":
            when = datetime.fromisoformat(e["eventDate"].replace("Z", "+00:00"))
            when = when if when.tzinfo else when.replace(tzinfo=timezone.utc)
            return {"registered": when.date().isoformat(), "days": (datetime.now(timezone.utc) - when).days, "source": url}
    raise Unavailable("no registration date published")


@lru_cache(maxsize=512)
def dmarc_policy(domain: str) -> str | None:
    try:
        for r in dns.resolver.resolve(f"_dmarc.{domain}", "TXT", lifetime=6):
            txt = b"".join(r.strings).decode("utf-8", "replace")
            if txt.lower().startswith("v=dmarc1"):
                m = re.search(r"(?i)\bp=(\w+)", txt)
                return m[1].lower() if m else "none"
        return None
    except (dns.resolver.NXDOMAIN, dns.resolver.NoAnswer):
        return None
    except dns.exception.DNSException as e:
        raise Unavailable("DNS lookup failed") from e


def lookalike(domain: str, official: str) -> bool:
    """True when a different domain is dressed up to resemble the official one."""
    if domain == official:
        return False
    raw, real = domain.split(".")[0].lower(), official.split(".")[0].lower()
    tokens = raw.split("-")
    if real in tokens:
        return True
    a = "".join(t for t in tokens if t not in FILLER) or raw.replace("-", "")
    b = real.replace("-", "")
    if a == b or (len(b) >= 5 and b in raw.replace("-", "")):
        return True
    return len(b) >= 5 and difflib.SequenceMatcher(None, a, b).ratio() >= 0.84


def _public_host(host: str) -> bool:
    try:
        infos = socket.getaddrinfo(host, None)
    except OSError:
        return False
    return bool(infos) and all(ipaddress.ip_address(i[4][0].split("%")[0]).is_global for i in infos)


def fetch_page(url: str, hops: int = 4) -> tuple[str, str]:
    """Fetch an official page. Every hop must be a public address on http(s); size is capped."""
    for _ in range(hops):
        p = urlparse(url)
        if p.scheme not in ("http", "https") or p.port not in (None, 80, 443) or not p.hostname or not _public_host(p.hostname):
            raise Unavailable("address not allowed")
        try:
            with _http.stream("GET", url, follow_redirects=False) as r:
                if r.is_redirect:
                    url = urljoin(url, r.headers.get("location", ""))
                    continue
                if r.status_code != 200:
                    raise Unavailable(f"site answered {r.status_code}")
                buf = b""
                for chunk in r.iter_bytes():
                    buf += chunk
                    if len(buf) > 1_500_000:
                        break
                return url, buf.decode(r.encoding or "utf-8", "replace")
        except (httpx.HTTPError, LookupError) as e:
            raise Unavailable(type(e).__name__) from e
    raise Unavailable("too many redirects")


def careers_link(site: str) -> str | None:
    url, html = fetch_page(site)
    for href, label in re.findall(r"(?is)<a\b[^>]*?href=[\"']([^\"'#]+)[\"'][^>]*>(.*?)</a>", html):
        if re.search(r"(?i)career|\bjobs?\b|join[\s-]?us", href + " " + re.sub(r"<[^>]+>", " ", label)):
            full = urljoin(url, href)
            if urlparse(full).scheme in ("http", "https"):
                return full
    return None
