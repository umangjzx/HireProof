"""Odd, broken and hostile input. Two promises: never a crash, and never Safe for something we could not read."""
import io
import json
import threading
import time

import cv2
import numpy as np
import pymupdf
import pytest
from conftest import check, run
from PIL import Image
from test_offers import GOOD, SCAM, STAFF

FEE = "\nPay Rs 2,499 registration fee to hr.bright@okaxis."


def upload(client, data, text=""):
    return client.post("/api/cases", data={"text": text}, files={"file": ("offer", data)})


def png(img):
    b = io.BytesIO()
    img.save(b, "PNG")
    return b.getvalue()


def pdf(*pages, **kw):
    d = pymupdf.open()
    for t in pages:
        d.new_page(**kw).insert_textbox((40, 40, 560, 800), t, fontsize=10)
    return d.tobytes()


# ---- Never Safe when part of the offer was not read ----
def test_the_same_pdf_without_tricks_is_safe(client):
    r = upload(client, pdf(GOOD, "Terms and conditions of employment apply to this page of the offer."))
    assert run(client, r.json()["id"])[-1]["verdict"] == "safe"


def test_fee_after_the_text_limit_is_not_safe(client):
    page = GOOD + "\n" + "We look forward to working with you. " * 80
    r = upload(client, pdf(*[page] * 9, FEE))
    assert r.status_code == 201
    assert run(client, r.json()["id"])[-1]["verdict"] != "safe"


def test_fee_after_page_ten_is_not_safe(client):
    r = upload(client, pdf(GOOD, *["Terms and conditions of employment apply to this page of the offer."] * 10, FEE))
    assert run(client, r.json()["id"])[-1]["verdict"] != "safe"


@pytest.mark.parametrize("ask", [
    "பதிவு கட்டணம் ரூ 2499 உடனே செலுத்தவும். இல்லையெனில் வாய்ப்பு ரத்து செய்யப்படும்.",
    "पंजीकरण शुल्क 2499 रुपये तुरंत जमा करें, नहीं तो आपकी सीट रद्द हो जाएगी।"])
def test_other_languages_are_not_safe(client, ask):
    assert check(client, GOOD + "\n" + ask)[1]["verdict"] != "safe"


def test_unreadable_attachment_with_good_text_is_not_safe(client):
    r = upload(client, png(Image.new("RGB", (600, 400), "white")), GOOD)
    assert r.status_code == 422 or run(client, r.json()["id"])[-1]["verdict"] != "safe"


def test_wrapped_denial_is_not_a_demand(client):
    text = GOOD.replace("We never charge any registration fee.", "\nPlease note that at Brightleaf Systems we never charge any\nregistration fee.")
    assert check(client, text)[1]["verdict"] == "safe"


# ---- Tricks that hide words from the rules ----
@pytest.mark.parametrize("ask", [
    "𝗣𝗮𝘆 𝗥𝘀 𝟮,𝟰𝟵𝟵 𝗿𝗲𝗴𝗶𝘀𝘁𝗿𝗮𝘁𝗶𝗼𝗻 𝗳𝗲𝗲 today.", "Pay Rs 2,499 regis\u200btration f\u200bee today.",
    "Pay Rs\u00a02,499 registration\u00a0fee today.", "Ｐａｙ Ｒｓ ２４９９ ｒｅｇｉｓｔｒａｔｉｏｎ ｆｅｅ today.", "PAY RS 2499 REGISTRATION FEE TODAY",
    "Pay Rs 2,499 registration\nfee today.", "P\u0430y the registration f\u0435e of Rs 2,499 today.", "Pay\r\nRs 2,499 registration fee today."])
def test_disguised_fee_is_blocked(client, ask):
    assert check(client, GOOD + "\n" + ask)[1]["verdict"] == "do_not_pay"


# ---- Never a crash ----
@pytest.mark.parametrize("text", [
    "\x00\x01\x02 Hello there, internship offer \x00", "😀" * 40, "<script>alert(1)</script><img src=x onerror=alert(1)> internship",
    "'; DROP TABLE cases; -- internship offer", "https://[bad url www. http:// @@@@ a@b upi://pay?pa= Rs", "." * 500, "\u202eexe.reffo internship offer text"])
def test_strange_text_gets_an_answer(client, text):
    assert check(client, text)[1]["verdict"] in ("verify", "do_not_pay")
    assert client.get("/api/portal/dashboard", headers=STAFF).status_code == 200


@pytest.mark.parametrize("text", ["", "   \n\t  ", "short", "a" * 20_001])
def test_empty_short_and_too_long_text_is_refused(client, text):
    assert client.post("/api/cases", data={"text": text}).status_code == 422


@pytest.mark.parametrize("text", ["a" * 20_000, "a." * 10_000, "a@" * 10_000, "9" * 20_000, "Rs 1," * 4_000, "pay " * 5_000,
                                  "www." * 5_000, "A " * 10_000, "aа" * 10_000, "-" * 20_000, "a@a-" * 5_000, "x\n" * 10_000, "your account " * 1_500, "it is " * 3_000, "fee " * 5_000])
def test_worst_case_text_is_fast(client, text):
    t = time.time()
    check(client, text)
    assert time.time() - t < 2


CUT = png(Image.effect_noise((300, 300), 90))
BROKEN = {"empty": b"", "cut png": CUT[:len(CUT) // 2], "png with bad middle": CUT[:200] + b"\0" * 50 + CUT[250:], "png header only": CUT[:8],
          "fake pdf": b"%PDF-1.7 nothing here", "cut pdf": pdf(SCAM)[:400], "zip": b"PK\x03\x04" + b"\0" * 200, "exe": b"MZ" + b"\0" * 300,
          "html": b"<html>offer</html>", "svg": b"<svg xmlns='http://www.w3.org/2000/svg'/>", "too big": b"\x89PNG" + b"0" * (10 * 1024 * 1024 + 1)}


@pytest.mark.parametrize("name", BROKEN)
def test_broken_files_are_refused(client, name):
    r = upload(client, BROKEN[name])
    assert r.status_code == 422 and isinstance(r.json()["detail"], str), r.text


@pytest.mark.parametrize("size", [(1, 1), (1, 3000), (3000, 1), (3, 30_000), (7000, 7000)])
def test_odd_image_sizes(client, size):
    t = time.time()
    assert upload(client, png(Image.new("L", size, 255))).status_code == 422  # nothing to read
    assert time.time() - t < 20


@pytest.mark.parametrize("mode", ["RGBA", "P", "L", "1", "CMYK", "I;16"])
def test_image_kinds(client, mode):
    page = pymupdf.open(stream=pdf(SCAM)).load_page(0).get_pixmap(dpi=150)
    img = Image.frombytes("RGB", (page.width, page.height), page.samples)
    img = Image.fromarray(np.array(img.convert("L")).astype("uint16") * 256) if mode == "I;16" else img.convert(mode)
    b = io.BytesIO()
    img.save(b, "TIFF" if mode == "CMYK" else "PNG")
    r = upload(client, b.getvalue())
    assert r.status_code == 201 and "registration" in r.json()["text"].lower()


def test_giant_and_locked_and_empty_pdfs(client):
    t = time.time()
    assert upload(client, pdf("", width=14_000, height=14_000)).status_code == 422
    assert time.time() - t < 20
    d = pymupdf.open(stream=pdf(SCAM))
    locked = d.tobytes(encryption=pymupdf.PDF_ENCRYPT_AES_256, user_pw="x", owner_pw="y")
    assert "password" in upload(client, locked).json()["detail"]
    assert upload(client, pdf("")).status_code == 422


@pytest.mark.parametrize("code", ["http://[bad", "upi://pay?pn=NoAddress", "upi://pay?pa=%00%ff", "WIFI:S:x;;", "plain words in a code"])
def test_strange_qr_codes(client, code):
    qr = cv2.resize(cv2.QRCodeEncoder.create().encode(code), None, fx=10, fy=10, interpolation=cv2.INTER_NEAREST)
    qr = cv2.copyMakeBorder(qr, 60, 60, 60, 60, cv2.BORDER_CONSTANT, value=255)
    r = upload(client, cv2.imencode(".png", qr)[1].tobytes(), "Scan this code to continue with the internship")
    assert r.status_code == 201 and run(client, r.json()["id"])[-1]["verdict"] == "verify"


# ---- Order and timing ----
def test_calls_in_the_wrong_order(client):
    c = client.post("/api/cases", data={"text": SCAM}).json()
    assert client.post(f"/api/cases/{c['id']}/report").status_code == 409
    for path in ("investigate", "report"):
        assert client.post(f"/api/cases/nope/{path}").status_code == 404
    assert client.post("/api/cases/nope/answers", json={}).status_code == 404
    assert client.patch("/api/portal/reports/999", json={"status": "cleared"}, headers=STAFF).status_code == 404
    assert client.patch("/api/portal/reports/999", json={"status": "wrong"}, headers=STAFF).status_code == 422
    assert client.get("/api/portal/reports?limit=-5&status=nothing", headers=STAFF).json() == []


@pytest.mark.parametrize("answers", [
    {}, {"company": ""}, {"company": "   "}, {"official_website": "not a site"}, {"official_website": "http://[::1"},
    {"official_website": "http://localhost:8000"}, {"sender_email": "", "payee_name": ""}, {"payee_name": "राम कुमार"}, {"company": "<b>x</b>"}])
def test_strange_answers(client, answers):
    c, _ = check(client, SCAM)
    assert client.post(f"/api/cases/{c['id']}/answers", json=answers).status_code == 200
    assert run(client, c["id"])[-1]["verdict"] == "do_not_pay"


@pytest.mark.parametrize("answers", [{"sender_email": "nope"}, {"company": "x" * 81}, {"company": 5}, []])
def test_bad_answers_are_refused(client, answers):
    c, _ = check(client, SCAM)
    assert client.post(f"/api/cases/{c['id']}/answers", json=answers).status_code == 422


def test_double_tap_on_report_makes_one_report(client):
    c, _ = check(client, SCAM)
    out = []
    ts = [threading.Thread(target=lambda: out.append(client.post(f"/api/cases/{c['id']}/report").status_code)) for _ in range(6)]
    [t.start() for t in ts], [t.join() for t in ts]
    assert out == [201] * 6
    assert len(client.get("/api/portal/reports", headers=STAFF).json()) == 1


def test_a_check_that_breaks_does_not_make_safe(client, monkeypatch):
    from app import agents, tools

    def boom(*a):
        raise RuntimeError("broken")
    monkeypatch.setattr(tools, "official_site", boom)
    assert check(client, GOOD)[1]["verdict"] == "verify"
    monkeypatch.setattr(agents, "hard_rules", boom)
    assert check(client, GOOD)[1]["verdict"] == "verify"


@pytest.mark.parametrize("answer", [None, {}, {"verdict": 5}, {"check": "nope"}, {"company": ["x"], "role": {"a": 1}}, {"verdict": "safe", "company": "Google"}])
def test_nonsense_from_the_model(client, monkeypatch, answer):
    from app import llm
    monkeypatch.setattr(llm, "ask_json", lambda *a: answer)
    assert check(client, SCAM)[1]["verdict"] == "do_not_pay"
    assert check(client, "Hello, we have an opening. Reply if interested in the internship.")[1]["verdict"] == "verify"


def test_case_says_whether_it_is_being_checked(client):
    """After a server restart nothing is running, so the app knows to start the scan again."""
    from app import main
    c = client.post("/api/cases", data={"text": SCAM}).json()
    assert client.get(f"/api/cases/{c['id']}").json()["running"] is False
    main._running.add(c["id"])
    try:
        assert client.get(f"/api/cases/{c['id']}").json()["running"] is True
    finally:
        main._running.discard(c["id"])


def test_unread_part_is_explained(client):
    c, rep = check(client, GOOD + "\nபதிவு கட்டணம் ரூ 2499 செலுத்தவும்")
    assert any("language" in e["detail"] for e in rep["could_not_check"])
