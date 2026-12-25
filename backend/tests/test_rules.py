import pytest

from app.extract import UPI, base_domain
from app.redact import redact
from app.rules import hard_rules
from app.tools import lookalike


@pytest.mark.parametrize("text,rule", [
    ("Pay ₹2,499 registration fee to confirm your seat", "fee"),
    ("Kindly transfer Rs. 1500 to block your slot.", "fee"),
    ("A refundable security deposit of Rs 3000 is required", "fee"),
    ("No worries, just pay the registration fee of Rs 500 today", "fee"),
    ("Training charges: 4999/-", "fee"),
    ("Never miss this chance, pay Rs 999 now", "fee"),
    ("Send Aadhaar, PAN and the OTP for verification", "otp"),
    ("Please share the one time password you receive", "otp"),
    ("Enter your UPI PIN on the next screen", "pin"),
    ("Scan this QR and approve to receive your first stipend payment", "receive"),
    ("Slot is blocked only after paying Rs 199 today", "fee"),
    ("Joining kit is ready. Kindly pay to hr.kit@okbank and share the reference number.", "fee"),
    ("Medical agency fee is ₹900.\nGPay 98765 43210", "fee"),
    ("Seat pakki hai, bas 15k dena hoga", "fee"),
    ("You will get a six digit code by SMS. Send me that code to finish registration.", "otp"),
    ("OTP aayega, mujhe bhejo", "otp"),
    ("Send these today:\nPAN\nDebit card front photo", "card"),
    ("Clients credit your bank account, you transfer the remaining amount after your cut", "mule"),
    ("Deposit 500 get back 800 in ten minutes", "task"),
    ("Rate hotels on Maps and send a screenshot, ₹40 per review", "task"),
    ("Backdoor joining available in top MNC", "backdoor"),
    ("Please install TeamViewer so our engineer can set up your phone", "remote"),
    ("Recharge your work wallet to unlock the remaining tasks and commission", "task"),
    ("ID card and kit 850 to be paid before joining", "fee"),
    ("Seat ke liye 700 advance bhej do", "fee"),
    ("You only bear the visa stamping cost of Rs 9,000", "fee"),
    ("We just need your Aadhaar OTP", "otp"),
    ("University's exam fee of Rs 900: GPay 98765 43210", "fee"),
    ("We never charge a fee. Only the background check fee of Rs 1,199 must be paid by you.", "fee"),
    ("The company bears half the training fee and you pay Rs 3,000.", "fee"),
    ("Pay the certification fee of Rs 999, we will reimburse it later.", "fee"),
    ("Beware of anyone asking for other fees, pay only the Rs 750 registration fee", "fee"),
    ("Do not delay and pay Rs 500 now", "fee"),
    ("This is not a fee, just a refundable deposit of Rs 1500 for the laptop.", "fee"),
])
def test_dangerous(text, rule):
    assert rule in [h["rule"] for h in hard_rules(text)]


@pytest.mark.parametrize("text", [
    "We never charge a registration fee at any stage of hiring.",
    "There is no application fee.",
    "Brightleaf does not ask candidates for any security deposit or training fee.",
    "We will pay Rs 25,000 per month as stipend.",
    "Stipend: Rs. 20,000 per month. Work from our Pune office.",
    "Monthly pay Rs 30000/month plus benefits",
    "Never share your OTP with anyone.",
    "Do not send your OTP or UPI PIN to any recruiter.",
    "Office address: MG Road, Bengaluru, PIN code 560001. Please send your resume.",
    "Your joining bonus of Rs 50,000 is paid after 6 months.",
    "The application fee already paid for the test is non-refundable.",
    "Type the OTP yourself and don't tell it to anyone.",
    "An OTP will be sent to your phone. Enter it on the test page to begin.",
    "Never share your debit card number or CVV with a recruiter.",
    "We are paying interns Rs 20,000 this season.",
    "Your salary is credited to your bank account on the last working day.",
    "Beware of anyone offering backdoor entry or prepaid tasks. We never do this.",
    "Role: review product videos for quality and write reports for the design team.",
    "If anyone asks you to pay a registration fee in our name, report it to us.",
    "Beware of fraudsters who demand security deposit or training charges.",
    "Background verification charges are paid by the company.",
    "We will reimburse your certification fee of Rs 4,000 after you pass.",
    "You will not be asked to pay Rs 500 or any other amount.",
    "We provide a laptop and pay Rs 1,000 for internet.",
    "Medical test charges will be borne by the employer.",
    "Some people pose as our recruiters and demand registration fees or a deposit through UPI. Do not pay them.",
    "Your gate pass OTP is 1234, show it to the guard along with your photo ID.",
    "If you resign within a year you will have to pay Rs 40,000 towards training.",
    "We do pay Rs 800 for each design we use.",
    "Pay the University's registration fee on its own student portal.",
])
def test_harmless(text):
    assert hard_rules(text) == []


def test_redaction():
    out = redact("Aadhaar 2345 6789 0123, PAN ABCDE1234F, account no 123456789012, OTP is 482913, call +91 98765 43210")
    for secret in ("2345 6789 0123", "ABCDE1234F", "123456789012", "482913"):
        assert secret not in out
    assert "98765 43210" in out


def test_upi_is_not_email():
    assert UPI.findall("pay hr.nimbus@okaxis or write to hr@nimbus.example") == ["hr.nimbus@okaxis"]


def test_domains():
    assert base_domain("mail.hr.company.co.in") == "company.co.in"
    assert lookalike("infosys-careers.com", "infosys.com")
    assert lookalike("infosyss.com", "infosys.com")
    assert lookalike("tcs-jobs.in", "tcs.com")
    assert not lookalike("matcstore.com", "tcs.com")
    assert not lookalike("zoho.com", "infosys.com")
