import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, String, Text, create_engine, func, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker

from . import config

engine = create_engine(config.DATABASE_URL,
                       connect_args={"check_same_thread": False} if config.DATABASE_URL.startswith("sqlite") else {})
Session = sessionmaker(engine, expire_on_commit=False)
STATUSES = ("new", "under_review", "confirmed_scam", "cleared")


def now():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Case(Base):
    __tablename__ = "cases"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    text: Mapped[str] = mapped_column(Text)  # redacted copy only
    claims: Mapped[dict] = mapped_column(JSON)
    answers: Mapped[dict] = mapped_column(JSON, default=dict)
    evidence: Mapped[list] = mapped_column(JSON, default=list)
    report: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    verdict: Mapped[str | None] = mapped_column(String(16), nullable=True)


class Report(Base):
    __tablename__ = "reports"
    id: Mapped[int] = mapped_column(primary_key=True)
    case_id: Mapped[str] = mapped_column(ForeignKey("cases.id"), unique=True)
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    status: Mapped[str] = mapped_column(String(20), default="new")
    case: Mapped[Case] = relationship()
    indicators: Mapped[list["Indicator"]] = relationship(cascade="all, delete-orphan")


class Indicator(Base):
    """A node in the scam graph: reports that share an indicator are linked."""
    __tablename__ = "indicators"
    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id"))
    kind: Mapped[str] = mapped_column(String(10))
    value: Mapped[str] = mapped_column(String(255), index=True)


def init():
    Base.metadata.create_all(engine)


def indicators_of(claims: dict, official: list[str]) -> list[tuple[str, str]]:
    """Never index the genuine company's own domain: it is the victim of the impersonation."""
    out = [("upi", v) for v in claims["upi"]] + [("phone", v) for v in claims["phones"]]
    out += [("email", e) for e in claims["emails"] if e.split("@")[1] not in official]
    out += [("domain", d) for d in claims["company_domains"] if d not in official]
    return list(dict.fromkeys(out))


def seen_before(pairs: list[tuple[str, str]], case_id: str) -> list[dict]:
    if not pairs:
        return []
    with Session() as s:
        rows = s.execute(
            select(Indicator.kind, Indicator.value, Report.status, func.count(func.distinct(Report.id)))
            .join(Report, Indicator.report_id == Report.id)
            .where(Indicator.value.in_([v for _, v in pairs]), Report.case_id != case_id, Report.status != "cleared")
            .group_by(Indicator.kind, Indicator.value, Report.status)).all()
    out: dict = {}
    for kind, value, status, n in rows:
        if (kind, value) in pairs:
            d = out.setdefault((kind, value), {"kind": kind, "value": value, "reports": 0, "confirmed": 0})
            d["reports"] += n
            d["confirmed"] += n if status == "confirmed_scam" else 0
    return list(out.values())
