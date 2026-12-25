import threading
import time

from conftest import check, run

from app import config, limits, main

TEXT = "Hello, we have an opening for you. Reply if interested in the internship role."


def scan(client, **headers):
    return client.post("/api/cases", data={"text": TEXT}, headers=headers)


def test_no_scan_limit_by_default(client):
    assert all(scan(client).status_code == 201 for _ in range(40))


def test_scan_limit_per_address(client, monkeypatch):
    monkeypatch.setattr(config, "SCANS_PER_HOUR", 2)
    monkeypatch.setattr(config, "TRUST_PROXY", True)
    codes = [scan(client, **{"X-Real-IP": "203.0.113.5"}).status_code for _ in range(3)]
    assert codes == [201, 201, 429]
    r = scan(client, **{"X-Real-IP": "203.0.113.5"})
    assert "Do not pay" in r.json()["detail"] and int(r.headers["retry-after"]) > 3000
    assert scan(client, **{"X-Real-IP": "203.0.113.6"}).status_code == 201


def test_fake_address_header_is_ignored_without_our_proxy(client, monkeypatch):
    monkeypatch.setattr(config, "SCANS_PER_HOUR", 1)
    assert scan(client, **{"X-Real-IP": "203.0.113.5"}).status_code == 201
    assert scan(client, **{"X-Real-IP": "203.0.113.6"}).status_code == 429


def test_one_ipv6_home_is_one_visitor(client, monkeypatch):
    monkeypatch.setattr(config, "SCANS_PER_HOUR", 1)
    monkeypatch.setattr(config, "TRUST_PROXY", True)
    assert scan(client, **{"X-Real-IP": "2001:db8:1:2::1"}).status_code == 201
    assert scan(client, **{"X-Real-IP": "2001:db8:1:2::ffff"}).status_code == 429


def test_daily_limit_covers_everyone_and_the_window_ends(client, monkeypatch):
    monkeypatch.setattr(config, "SCANS_PER_DAY", 1)
    monkeypatch.setattr(config, "TRUST_PROXY", True)
    assert scan(client, **{"X-Real-IP": "203.0.113.5"}).status_code == 201
    assert scan(client, **{"X-Real-IP": "203.0.113.6"}).status_code == 429
    later = time.monotonic() + limits.DAY + 1
    monkeypatch.setattr(limits.time, "monotonic", lambda: later)
    assert scan(client, **{"X-Real-IP": "203.0.113.6"}).status_code == 201


def test_rechecks_count_as_scans(client, monkeypatch):
    c, _ = check(client, TEXT)
    monkeypatch.setattr(config, "SCANS_PER_HOUR", 1)
    codes = [client.post(f"/api/cases/{c['id']}/answers", json={"company": "Tiny Startup Labs"}).status_code for _ in range(2)]
    assert codes == [200, 429]


def test_report_limit(client, monkeypatch):
    monkeypatch.setattr(config, "REPORTS_PER_HOUR", 1)
    c, _ = check(client, TEXT)
    assert [client.post(f"/api/cases/{c['id']}/report").status_code for _ in range(2)] == [201, 429]


def test_wrong_passwords_lock_even_the_right_one(client):
    bad, good = {"Authorization": "Bearer nope"}, {"Authorization": "Bearer test-staff"}
    assert client.get("/api/portal/dashboard", headers=good).status_code == 200
    assert [client.get("/api/portal/dashboard", headers=bad).status_code for _ in range(10)] == [401] * 10
    assert client.get("/api/portal/dashboard", headers=good).status_code == 429


def test_scans_wait_their_turn_and_a_full_queue_is_refused(client, monkeypatch):
    ids = [scan(client).json()["id"] for _ in range(3)]
    gate, active, most, real = threading.Event(), [0], [0], main._events

    def slow(case_id):
        active[0] += 1
        most[0] = max(most[0], active[0])
        gate.wait(10)
        yield from real(case_id)
        active[0] -= 1
    monkeypatch.setattr(main, "_events", slow)
    monkeypatch.setattr(main, "_slots", threading.Semaphore(1))
    monkeypatch.setattr(config, "MAX_RUNNING", 1)
    monkeypatch.setattr(config, "MAX_WAITING", 1)
    out = {}
    ts = []
    for i in ids[:2]:
        t = threading.Thread(target=lambda i=i: out.update({i: client.post(f"/api/cases/{i}/investigate").text}))
        t.start()
        ts.append(t)
        end = time.time() + 5
        while i not in main._running and time.time() < end:
            time.sleep(0.01)
    r = client.post(f"/api/cases/{ids[2]}/investigate")
    assert r.status_code == 503 and "Do not pay" in r.json()["detail"]
    gate.set()
    for t in ts:
        t.join(10)
    assert most[0] == 1
    assert sum("event: waiting" in x for x in out.values()) == 1
    assert all("event: report" in x for x in out.values())
    assert run(client, ids[2])[-1]["type"] == "report"  # room again
