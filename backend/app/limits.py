"""Usage limits, so one visitor cannot overload a public server.

Counts are kept in memory: run a single server process, and a restart clears them.
Students on one college network often share an address, so keep per-address limits generous.
"""
import ipaddress
import threading
import time
from collections import deque

from fastapi import HTTPException, Request

from . import config

HOUR, DAY = 3600, 86400
_hits: dict[tuple[str, str], deque] = {}
_lock = threading.Lock()


def address(request: Request) -> str:
    """The visitor's address. X-Real-IP is believed only when our own web server sets it."""
    raw = request.client.host if request.client else ""
    if config.TRUST_PROXY:
        raw = request.headers.get("x-real-ip", raw)
    try:
        ip = ipaddress.ip_address(raw)
    except ValueError:
        return raw[:64]
    # One home or phone gets a whole IPv6 /64, so count it as one visitor.
    return str(ipaddress.ip_network(f"{ip}/64", strict=False)) if ip.version == 6 else str(ip)


def _recent(key: tuple[str, str], window: int, now: float) -> deque:
    q = _hits.setdefault(key, deque())
    while q and q[0] <= now - window:
        q.popleft()
    return q


def _refuse(message: str, wait: float):
    raise HTTPException(429, message, headers={"Retry-After": str(max(1, int(wait)))})


def spend(*rules: tuple[str, str, int, int, str]):
    """Each rule is (action, who, limit, window, message). Counts only if every rule allows it. Limit 0 = no limit."""
    now = time.monotonic()
    with _lock:
        if len(_hits) > 10_000:  # forget visitors who have not been seen for a day
            for k in [k for k, q in _hits.items() if not q or q[-1] <= now - DAY]:
                del _hits[k]
        queues = []
        for action, who, limit, window, message in rules:
            if not limit:
                continue
            q = _recent((action, who), window, now)
            if len(q) >= limit:
                _refuse(message, q[0] + window - now)
            queues.append(q)
        for q in queues:
            q.append(now)


def scan(request: Request):
    """New offers, and re-checks of old ones: both use the AI."""
    spend(("scan", address(request), config.SCANS_PER_HOUR, HOUR,
           "Too many offers were checked from your network. Try again in an hour. Do not pay until you have checked."),
          ("scan", "everyone", config.SCANS_PER_DAY, DAY,
           "HireProof has reached its limit for today. Try again tomorrow. Do not pay until you have checked."))


def report(request: Request):
    spend(("report", address(request), config.REPORTS_PER_HOUR, HOUR, "Too many reports from your network. Try again in an hour."))


def check_logins(who: str):
    with _lock:
        now = time.monotonic()
        q = _recent(("login", who), HOUR // 4, now)
        if len(q) >= config.WRONG_LOGINS:
            _refuse("Too many wrong passwords. Try again in 15 minutes.", q[0] + HOUR // 4 - now)


def wrong_login(who: str):
    with _lock:
        _recent(("login", who), HOUR // 4, time.monotonic()).append(time.monotonic())
