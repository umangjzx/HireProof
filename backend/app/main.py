import json
import logging
import queue
import re
import secrets
import threading
from collections import Counter
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select

from . import config, limits, store
from .extract import EMAIL, FREE_MAIL, NOT_SENDER, base_domain, extract
from .graph import STALE, investigate
from .intake import IntakeError, clean, parse_upi, read_upload, unread_script
from .redact import redact

log = logging.getLogger("hireproof")
store.init()
app = FastAPI(title="HireProof API", version="0.1")
app.add_middleware(CORSMiddleware, allow_origins=[config.FRONTEND_ORIGIN], allow_methods=["*"], allow_headers=["*"])
_running: set[str] = set()
_lock = threading.Lock()
_slots = threading.Semaphore(config.MAX_RUNNING)


def _case(s, case_id: str) -> store.Case:
    c = s.get(store.Case, case_id)
    if not c:
        raise HTTPException(404, "Case not found")
    return c


def _utc(t: datetime) -> str:
    """SQLite drops the time zone, so say it is UTC or browsers show the wrong time."""
    return (t if t.tzinfo else t.replace(tzinfo=timezone.utc)).isoformat()


def _view(c: store.Case) -> dict:
    return {"id": c.id, "created": _utc(c.created), "text": c.text, "claims": c.claims, "answers": c.answers,
            "evidence": c.evidence, "report": c.report, "verdict": c.verdict, "running": c.id in _running}


@app.get("/api/health")
def health():
    return {"ok": True, "llm": config.LLM_PROVIDER, "portal": bool(config.STAFF_TOKEN)}


@app.post("/api/cases", status_code=201, dependencies=[Depends(limits.scan)])
def create_case(text: str = Form("", max_length=config.MAX_TEXT), file: UploadFile | None = File(None)):
    """Scan an offer: pasted text, a PDF, a screenshot or a QR code. The upload itself is not kept."""
    codes, parts, not_read = [], [text.strip()], []
    if file is not None:
        try:
            up = read_upload(file.file.read(config.MAX_UPLOAD + 1))
        except IntakeError as e:
            raise HTTPException(422, str(e)) from e
        parts.append(up["text"].strip())
        if up["not_read"]:
            not_read.append(up["not_read"])
        elif len(up["text"].strip()) < 15 and not up["codes"]:
            not_read.append("No text could be read from the attached file.")
        for code in up["codes"]:
            upi = parse_upi(code)
            if upi:
                codes.append(upi)
                parts.append(f"[QR code pays to UPI ID {upi['id']}]")
            else:
                parts.append(f"[QR code contains: {code[:300]}]")
    full = redact(clean("\n".join(p for p in parts if p)))
    if len(full) > config.MAX_TEXT:
        full = full[:config.MAX_TEXT]
        not_read.append("The offer is very long, so its last part was not read.")
    if unread_script(full):
        not_read.append("Part of the offer is in a language or lettering that our rules cannot read.")
    if len(full) < 15:
        raise HTTPException(422, "We could not read enough text. Paste the offer or upload a clearer image.")
    with store.Session.begin() as s:
        c = store.Case(text=full, claims={**extract(full, codes), "not_read": not_read}, answers={}, evidence=[])
        s.add(c)
        s.flush()
        return _view(c)


@app.get("/api/cases/{case_id}")
def get_case(case_id: str):
    with store.Session() as s:
        return _view(_case(s, case_id))


def _events(case_id: str):
    try:
        with store.Session() as s:
            c = _case(s, case_id)
            args = (c.id, c.text, c.claims, c.answers, list(c.evidence))
        found, report = args[4], None
        for e in investigate(*args):
            if e["type"] == "evidence":
                found = found + [{k: v for k, v in e.items() if k != "type"}]
            elif e["type"] == "report":
                report = {k: v for k, v in e.items() if k != "type"}
                with store.Session.begin() as s:  # save before telling the client it is finished
                    c = _case(s, case_id)
                    c.evidence, c.report, c.verdict = found, report, report["verdict"]
            yield f"event: {e['type']}\ndata: {json.dumps(e)}\n\n"
    except Exception:
        log.exception("investigation failed")
        yield 'event: failed\ndata: {"message": "The investigation stopped unexpectedly. Do not pay. Please try again."}\n\n'
    finally:
        with _lock:
            _running.discard(case_id)


def _follow(q: queue.Queue):
    while (chunk := q.get()) is not None:
        yield chunk


@app.post("/api/cases/{case_id}/investigate")
def run_case(case_id: str):
    """Runs the agents and streams every step as server-sent events.

    The work runs in its own thread, so it finishes and is saved even if the phone disconnects.
    """
    with store.Session() as s:
        _case(s, case_id)
    with _lock:
        if case_id in _running:
            raise HTTPException(409, "This offer is already being checked")
        if len(_running) >= config.MAX_RUNNING + config.MAX_WAITING:
            raise HTTPException(503, "Many offers are being checked right now. Do not pay. Try again in a few minutes.",
                                headers={"Retry-After": "120"})
        _running.add(case_id)
    q: queue.Queue = queue.Queue()

    def work():
        if not _slots.acquire(blocking=False):
            q.put("event: waiting\ndata: {}\n\n")
            _slots.acquire()
        try:
            for chunk in _events(case_id):
                q.put(chunk)
        finally:
            _slots.release()
            q.put(None)
    threading.Thread(target=work, daemon=True).start()
    return StreamingResponse(_follow(q), media_type="text/event-stream", headers={"Cache-Control": "no-cache"})


class Answers(BaseModel):
    company: str | None = Field(None, max_length=80)
    official_website: str | None = Field(None, max_length=200)
    sender_email: str | None = Field(None, max_length=200)
    payee_name: str | None = Field(None, max_length=80)


@app.post("/api/cases/{case_id}/answers", dependencies=[Depends(limits.scan)])
def answer(case_id: str, body: Answers):
    """Save the student's answers. Call /investigate again to redo only the affected checks."""
    given = {k: (v or "").strip() for k, v in body.model_dump(exclude_unset=True).items()}
    if given.get("sender_email") and not EMAIL.fullmatch(given["sender_email"]):
        raise HTTPException(422, "That does not look like an email address")
    with _lock:
        if case_id in _running:
            raise HTTPException(409, "This offer is being checked. Wait for it to finish.")
        with store.Session.begin() as s:
            c = _case(s, case_id)
            claims = dict(c.claims)
            if given.get("company"):
                claims["company"] = given["company"]
            if given.get("sender_email"):
                e = given["sender_email"].lower()
                d = base_domain(e.split("@")[1])
                claims["emails"] = list(dict.fromkeys([*claims["emails"], e]))
                if d not in FREE_MAIL:
                    claims["email_domains"] = list(dict.fromkeys([*claims["email_domains"], d]))
                    if d not in NOT_SENDER:
                        claims["company_domains"] = list(dict.fromkeys([*claims["company_domains"], d]))
            stale = set().union(*(STALE[k] for k, v in given.items() if v)) if given else set()
            c.claims, c.answers = claims, {**c.answers, **given}
            c.evidence = [e for e in c.evidence if e["check"] not in stale]
            c.report, c.verdict = None, None
            s.flush()
            return _view(c)


@app.post("/api/cases/{case_id}/report", status_code=201, dependencies=[Depends(limits.report)])
def report_case(case_id: str):
    """Send the offer to the placement cell and link its contacts into the scam graph."""
    with _lock, store.Session.begin() as s:  # a double tap must not make two reports
        c = _case(s, case_id)
        if not c.report:
            raise HTTPException(409, "Check the offer before reporting it")
        old = s.scalar(select(store.Report).where(store.Report.case_id == case_id))
        if old:
            return {"report_id": old.id, "status": old.status}
        r = store.Report(case_id=case_id, status="new", indicators=[
            store.Indicator(kind=k, value=v) for k, v in store.indicators_of(c.claims, c.report["official_domains"])])
        s.add(r)
        s.flush()
        return {"report_id": r.id, "status": r.status}


# ---- Placement cell portal ----
def staff(request: Request, authorization: str = Header("")):
    if not config.STAFF_TOKEN:
        raise HTTPException(503, "The portal is off. Set STAFF_TOKEN in backend/.env")
    who = limits.address(request)
    limits.check_logins(who)
    if not secrets.compare_digest(authorization.encode(), f"Bearer {config.STAFF_TOKEN}".encode()):
        if authorization:
            limits.wrong_login(who)
        raise HTTPException(401, "Staff access only")


@app.get("/api/portal/reports", dependencies=[Depends(staff)])
def reports(status: str | None = None, limit: int = 100):
    with store.Session() as s:
        q = select(store.Report).order_by(store.Report.id.desc()).limit(min(max(limit, 1), 500))
        if status:
            q = q.where(store.Report.status == status)
        return [{"id": r.id, "created": _utc(r.created), "status": r.status, "case_id": r.case_id, "verdict": r.case.verdict,
                 "company": r.case.claims["company"], "role": r.case.claims["role"], "text": r.case.text,
                 "red_flags": [f["title"] for f in (r.case.report or {}).get("red_flags", [])],
                 "indicators": [{"kind": i.kind, "value": i.value} for i in r.indicators]} for r in s.scalars(q)]


class StatusIn(BaseModel):
    status: str


@app.patch("/api/portal/reports/{report_id}", dependencies=[Depends(staff)])
def set_status(report_id: int, body: StatusIn):
    if body.status not in store.STATUSES:
        raise HTTPException(422, f"Status must be one of {', '.join(store.STATUSES)}")
    with store.Session.begin() as s:
        r = s.get(store.Report, report_id)
        if not r:
            raise HTTPException(404, "Report not found")
        r.status = body.status
        return {"id": r.id, "status": r.status}


@app.get("/api/portal/dashboard", dependencies=[Depends(staff)])
def dashboard():
    with store.Session() as s:
        verdicts = dict(s.execute(select(store.Case.verdict, func.count()).where(store.Case.verdict.is_not(None)).group_by(store.Case.verdict)).all())
        techniques = Counter()
        for rep in s.scalars(select(store.Case.report).where(store.Case.verdict.in_(["do_not_pay", "verify"])).order_by(store.Case.created.desc()).limit(1000)):
            techniques.update({re.sub(r"\s*\(.*\)$", "", f["title"]) for f in (rep or {}).get("red_flags", [])
                               if f["check"] in ("financial.money", "authenticity.consistency") and "Payee" not in f["title"]})
        top = s.execute(select(store.Indicator.kind, store.Indicator.value, func.count().label("n")).join(store.Report)
                        .where(store.Report.status != "cleared").group_by(store.Indicator.kind, store.Indicator.value)
                        .order_by(func.count().desc()).limit(50)).all()
        return {"offers_checked": sum(verdicts.values()), "verdicts": {k: verdicts.get(k, 0) for k in ("safe", "verify", "do_not_pay")},
                "reports_by_status": dict(s.execute(select(store.Report.status, func.count()).group_by(store.Report.status)).all()),
                "top_techniques": [{"title": t, "count": n} for t, n in techniques.most_common(10)],
                "top_indicators": [{"kind": k, "value": v, "reports": n} for k, v, n in top]}
