"""The five specialist agents.

Each check returns evidence: what was checked, what was found, the source and the time.
level: red (strong warning) | amber (inconsistent) | good (supports the claim) | unknown (could not check) | info
"""
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Callable

from . import llm, store, tools
from .extract import FREE_MAIL, SHORTENERS, base_domain, host_of
from .rules import hard_rules, sentences


def ev(check: str, level: str, title: str, detail: str = "", source: str = "Offer text", url: str | None = None,
       quote: str | None = None, **data) -> dict:
    return {"agent": check.split(".")[0], "check": check, "level": level, "title": title, "detail": detail, "source": source,
            "url": url, "quote": quote, "checked_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "data": data}


def quote_for(text: str, needle: str) -> str | None:
    return next((s[:300] for s in sentences(text) if needle.lower() in s.lower()), None)


def official(state) -> dict | None:
    """{'domains', 'independent'}: independent is False when only the student told us the site."""
    for e in state["evidence"]:
        if e["check"] == "company.official_site" and e["data"].get("domains"):
            return e["data"]
    return None


# ---- Company ----
def official_site(st):
    c, check, name = st["claims"], "company.official_site", st["claims"]["company"]
    try:
        hit = tools.official_site(name)
    except tools.Unavailable:
        hit, note = None, "The public company directory could not be reached."
    else:
        note = f"No exact match for \"{name}\" in the public directory. Small or new companies are often missing."
    if hit:
        return [ev(check, "info", f"Official website of {hit['name']} is {hit['domains'][0]}",
                   "This proves the company exists, not that it sent this offer.", "Wikidata", hit["source"],
                   domains=hit["domains"], site=hit["url"], independent=True)]
    given = st["answers"].get("official_website")
    if given and "." in host_of(given):
        d = base_domain(host_of(given))
        return [ev(check, "info", f"You gave {d} as the official website", note + " We could not confirm it independently.",
                   "Student", domains=[d], site=f"https://{host_of(given)}", independent=False)]
    return [ev(check, "unknown", "Could not find the company's official website", note, "Wikidata")]


def domain_match(st):
    c, check, off = st["claims"], "company.domain_match", official(st)
    out = []
    for d in c["company_domains"]:
        where = "Sender email" if d in c["email_domains"] else "Link in the offer"
        q = quote_for(st["text"], d)
        if d in off["domains"]:
            out.append(ev(check, "good", f"{where} uses the official domain {d}", "", "Official site comparison", quote=q, domain=d))
        elif any(tools.lookalike(d, o) for o in off["domains"]):
            out.append(ev(check, "red", f"{d} imitates the official domain {off['domains'][0]}",
                          "It looks similar but is a different website.", "Official site comparison", quote=q, domain=d))
        else:
            out.append(ev(check, "amber", f"{d} is not the company's known domain ({off['domains'][0]})",
                          "It may be a hiring partner. Ask the company through its official site.", "Official site comparison",
                          quote=q, domain=d))
    return out


def domain_age(st):
    check, off, out = "company.domain_age", official(st), []
    known = off["domains"] if off and off["independent"] else []
    for d in [d for d in st["claims"]["company_domains"] if d not in known][:3]:
        try:
            a = tools.domain_age(d)
        except tools.Unavailable as e:
            out.append(ev(check, "unknown", f"Could not check the age of {d}", str(e), "RDAP"))
            continue
        level = "red" if a["days"] < 90 else "amber" if a["days"] < 365 else "info"
        out.append(ev(check, level, f"{d} was registered {a['days']} days ago", f"Registered on {a['registered']}.", "RDAP",
                      a["source"], quote_for(st["text"], d), days=a["days"]))
    return out


def careers_page(st):
    check, off, role = "company.careers_page", official(st), st["claims"]["role"]
    if not off["independent"]:
        return [ev(check, "unknown", "Careers page not checked", "The official website is not independently confirmed.")]
    try:
        link = tools.careers_link(off["site"])
        if not link:
            return [ev(check, "unknown", "No careers link found automatically", "Look for the role on the official site yourself.",
                       "Official website", off["site"])]
        if role:
            _, html = tools.fetch_page(link)
            if role.lower() in re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html)).lower():
                return [ev(check, "good", f"\"{role}\" appears on the official careers page", "", "Official careers page", link)]
    except tools.Unavailable as e:
        return [ev(check, "unknown", "Could not read the official website", str(e), "Official website", off["site"])]
    return [ev(check, "unknown", "Role not seen on the careers page we could read",
               "Many careers pages load jobs later, so this is not proof. Search there yourself.", "Official careers page", link)]


# ---- Recruiter ----
def recruiter_identity(st):
    c, check, off, out = st["claims"], "recruiter.identity", official(st), []
    free = [e for e in c["emails"] if e.split("@")[1] in FREE_MAIL]
    for e in free[:2]:
        out.append(ev(check, "amber", f"Recruiter uses a free email address ({e})", "Companies normally write from their own domain.",
                      quote=quote_for(st["text"], e)))
    for d in c["email_domains"]:
        if off and d in off["domains"]:
            try:
                p = tools.dmarc_policy(d)
            except tools.Unavailable:
                p = None
            strong = p in ("quarantine", "reject")
            out.append(ev(check, "info", f"{d} {'blocks' if strong else 'may not block'} forged sender addresses",
                          "The address in a pasted message can still be typed by anyone. Check the real sender in your mail app.",
                          "DNS (DMARC)", dmarc=p))
    if any("linkedin.com" in u.lower() for u in c["links"]):
        out.append(ev(check, "unknown", "LinkedIn profile not checked", "We do not scrape LinkedIn. Compare the profile with the official site."))
    if not c["emails"]:
        out.append(ev(check, "unknown", "No recruiter email in the offer", "Ask for a message from a company-domain email."))
    return out or [ev(check, "unknown", "Could not confirm who the recruiter is", "Nothing public links this person to the company.")]


# ---- Financial ----
def money(st):
    c, check = st["claims"], "financial.money"
    out = [ev(check, "red", h["title"], "Fixed safety rule. A genuine employer does not do this.", quote=h["quote"], rule=h["rule"])
           for h in hard_rules(st["text"])]
    for s in sentences(st["text"]):
        if re.search(r"(?i)biometric|face\s*(?:scan|verification)|selfie\s+video|fingerprint", s):
            out.append(ev(check, "red", "Asks for a face or fingerprint scan", "Not needed to receive a job offer.", quote=s[:300]))
            break
    for s in sentences(st["text"]):
        if re.search(r"(?i)aadh?aar|\bpan\b(?:\s*card)?|bank\s+(?:details|account|statement)|cancelled\s+cheque|passbook", s) and \
                re.search(r"(?i)send|share|submit|provide|upload|forward|need|require", s) and \
                not re.search(r"(?i)\b(?:never|do\s*n[o']t|don['’]t|not)\b", s):
            out.append(ev(check, "amber", "Asks for ID or bank documents",
                          "Normal after joining, risky before the offer is verified.", quote=s[:300]))
            break
    if c["upi"]:
        out.append(ev(check, "amber", f"Contains a UPI ID ({', '.join(c['upi'][:3])})",
                      "The name inside a QR code can be faked, so we do not trust it.", quote=quote_for(st["text"], c["upi"][0])))
        payee = st["answers"].get("payee_name")
        if payee and c["company"]:
            a, b = set(tools.core_name(payee).split()), set(tools.core_name(c["company"]).split())
            if a & b:
                out.append(ev(check, "info", "Payee name resembles the company name", "Still never pay to be hired.", "Your UPI app"))
            else:
                out.append(ev(check, "red", f"Payee \"{payee}\" is not {c['company']}", "The money would go to someone else.", "Your UPI app"))
    # Something we could not read may ask for money, so never call the money check good.
    out += [ev(check, "unknown", "Not all of this offer was checked", why + " Read that part yourself and do not pay.") for why in c.get("not_read", [])]
    return out or [ev(check, "good", "No payment, OTP or document request found")]


# ---- Authenticity ----
def consistency(st):
    text, c, check, out = st["text"], st["claims"], "authenticity.consistency", []

    def flag(pattern, level, title, detail=""):
        s = next((s for s in sentences(text) if re.search(pattern, s, re.I)), None)
        if s:
            out.append(ev(check, level, title, detail, quote=s[:300]))
    flag(r"within\s+\d+\s*(?:min|hour|hr)|in\s+\d+\s*min|expires?\s+(?:in|today|tonight)|immediately|urgent|last\s+(?:chance|seat)|"
         r"lose\s+(?:the|your)\s+(?:seat|offer)|only\s+\d+\s+(?:seats?|slots?)", "amber", "Pressures you to act fast")
    flag(r"(?:no|without)\s+(?:any\s+)?(?:interview|experience\s+needed|test)|direct(?:ly)?\s+(?:joining|selected|selection)|100\s*%\s*(?:job|placement)|guaranteed\s+(?:job|placement|income)",
         "amber", "Promises a job without real selection")
    flag(r"(?:contact|message|text|reply|join)\b[^.\n]{0,40}(?:whats\s*app|telegram)|(?:wa\.me|t\.me)/", "amber",
         "Moves the conversation to WhatsApp or Telegram")
    flag(r"(?:like|rate|review|subscribe)\b[^.\n]{0,40}(?:videos?|hotels?|products?|channels?)[^.\n]{0,40}(?:earn|₹|rs\b)|earn\b[^.\n]{0,40}(?:per\s+day|daily)[^.\n]{0,40}(?:home|part)",
         "red", "Matches the \"easy online task\" scam pattern")
    short = [u for u in c["links"] if base_domain(host_of(u)) in SHORTENERS or "forms.gle" in u]
    if short:
        out.append(ev(check, "amber", "Uses a link that hides where it goes", "We did not open it, and you should not either.", quote=quote_for(text, short[0])))
    return out or [ev(check, "good", "No pressure tactics or contradictions found", "Good wording alone proves nothing.")]


OPINION = {"type": "object", "properties": {"verdict": {"type": "string", "enum": ["safe", "verify", "do_not_pay"]}}, "required": ["verdict"]}
OPINION_PROMPT = ("You protect Indian students from fake job offers. Answer 'do_not_pay' if the offer is a scam or dangerous, "
                  "'safe' if it looks genuine, 'verify' if you are unsure.")


def ai_opinion(st):
    """The model's own judgement. It can add a warning, but it can never help an offer become Safe."""
    check, source = "authenticity.ai_opinion", "AI model"
    said = (llm.ask_json(OPINION_PROMPT, st["text"][:4000], OPINION, 40) or {}).get("verdict")
    note = "This is an AI opinion and can be wrong. It never makes an offer Safe."
    if said == "do_not_pay":
        return [ev(check, "red", "The AI reader thinks this is a scam", note, source, ai=True)]
    if said in ("safe", "verify"):
        return [ev(check, "info", "The AI reader found no clear scam" if said == "safe" else "The AI reader is unsure", note, source)]
    return [ev(check, "unknown", "No AI opinion", "The AI model was not available.", source)]


# ---- Threat intelligence ----
def scam_graph(st):
    check, off = "threat.scam_graph", official(st)
    pairs = store.indicators_of(st["claims"], off["domains"] if off and off["independent"] else [])
    out = []
    for m in store.seen_before(pairs, st["case_id"]):
        if m["confirmed"]:
            # Money to a confirmed scam account is always Do Not Pay. Phones and domains are not fixed
            # rules, because scammers also quote a real company's contacts.
            rule = {"rule": "confirmed_upi"} if m["kind"] == "upi" else {}
            out.append(ev(check, "red", f"{m['kind'].upper()} {m['value']} is in a confirmed scam report",
                          "Confirmed by placement cell staff.", "HireProof scam graph", quote=quote_for(st["text"], m["value"]), **rule))
        else:
            out.append(ev(check, "amber", f"{m['kind'].upper()} {m['value']} was reported by {m['reports']} other student(s)",
                          "Not reviewed by staff yet.", "HireProof scam graph", quote=quote_for(st["text"], m["value"])))
    return out or [ev(check, "info", "Not reported here before", "A new scam would also show this.", "HireProof scam graph")]


@dataclass(frozen=True)
class Check:
    purpose: str
    run: Callable
    ready: Callable  # can it run with what we know so far?


def _site_settled(st) -> bool:
    """These checks compare against the official site, so look that up first when a company is named."""
    return not st["claims"]["company"] or any(e["check"] == "company.official_site" for e in st["evidence"])


def _unknown_domains(st) -> bool:
    off = official(st)
    return bool(set(st["claims"]["company_domains"]) - set(off["domains"] if off and off["independent"] else []))


# Order is the fallback plan when no model is available.
CHECKS: dict[str, Check] = {
    "financial.money": Check("see if money, OTP or ID documents are being taken", money, lambda s: True),
    "company.official_site": Check("find the company's real website", official_site, lambda s: bool(s["claims"]["company"])),
    "company.domain_match": Check("compare the sender's domain with the real one", domain_match,
                                  lambda s: bool(official(s) and s["claims"]["company_domains"])),
    "company.domain_age": Check("see how new the sender's domain is", domain_age, _unknown_domains),
    "threat.scam_graph": Check("see if other students reported these contacts", scam_graph, _site_settled),
    "recruiter.identity": Check("check whether the recruiter belongs to the company", recruiter_identity, _site_settled),
    "authenticity.consistency": Check("look for pressure tactics and contradictions", consistency, lambda s: True),
    "authenticity.ai_opinion": Check("ask the AI reader whether the whole message looks like a scam", ai_opinion, lambda s: True),
    "company.careers_page": Check("look for the role on the official careers page", careers_page, lambda s: bool(official(s))),
}
