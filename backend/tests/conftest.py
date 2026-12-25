import os
import tempfile

# Set before the app is imported: never touch the real database, model or token.
os.environ.update(DATABASE_URL="sqlite:///" + os.path.join(tempfile.mkdtemp(), "t.db").replace("\\", "/"),
                  LLM_PROVIDER="none", STAFF_TOKEN="test-staff")

import json

import pytest
from fastapi.testclient import TestClient

from app import limits, main, store, tools

SITES = {"brightleaf systems": ("brightleaf.example", "Brightleaf Systems")}


@pytest.fixture
def client(monkeypatch):
    store.Base.metadata.drop_all(store.engine)
    store.init()
    limits._hits.clear()

    def site(name):
        hit = SITES.get(tools.norm_name(name))
        return hit and {"name": hit[1], "url": f"https://{hit[0]}/", "domains": [hit[0]], "source": "https://wikidata.example"}

    def age(d):
        if "careers" in d:
            return {"registered": "2026-12-15", "days": 9, "source": "rdap"}
        return {"registered": "2010-01-01", "days": 6000, "source": "rdap"}
    monkeypatch.setattr(tools, "official_site", site)
    monkeypatch.setattr(tools, "domain_age", age)
    monkeypatch.setattr(tools, "dmarc_policy", lambda d: "reject")
    monkeypatch.setattr(tools, "careers_link", lambda s: None)
    return TestClient(main.app)


def run(client, case_id):
    r = client.post(f"/api/cases/{case_id}/investigate")
    assert r.status_code == 200
    ev = [json.loads(l[6:]) for l in r.text.splitlines() if l.startswith("data: ")]
    assert ev[-1].get("type") == "report", ev[-1]
    return ev


def check(client, text=None, **kw):
    r = client.post("/api/cases", data={"text": text or ""}, **kw)
    assert r.status_code == 201, r.text
    return r.json(), run(client, r.json()["id"])[-1]
