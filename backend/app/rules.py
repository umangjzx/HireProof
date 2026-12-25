"""Safety floor: plain code. Nothing a model or an offer says can switch these off."""
import re

MONEY = r"(?:₹|\brs\.?|\binr|\brupees)\s*[\d,]+|\b[\d,]{3,}\s*(?:/-|rupees|rs\b|inr\b)"
FEE = (r"\b(?:registration|security|training|processing|onboarding|joining|laptop|kit|document(?:ation)?|verification|"
       r"refundable|caution|enrol?lment|application|admin(?:istration)?|certificat(?:e|ion)|background|interview|"
       r"confirmation|seat|slot|gate\s*pass|id\s*card|uniform|medical|visa|stamping)\b[\w\s/&-]{0,25}\b(?:fees?|deposit|charges?|payment|amount|(?<!its )(?<!our )(?<!own )costs?)\b")
SALARY = r"(?i)per\s*(?:month|annum|year|week|day|hour)|/\s*(?:month|mo|year|week|day|hr|hour)\b|\bp\.?m\b|\blpa\b|\bctc\b|stipend|salary|monthly"
ASK = r"\b(?:share|send|provide|tell|give|forward|submit|enter|type|need|require[sd]?|reply\s+with|along\s+with|message\s+us)\b"
SHARE = (r"\b(?:share|send|provide|tell|give|forward|submit|reply\s+with|message\s+(?:us|me)|"
         r"we\s+(?:(?:will|just|only|also)\s+)?(?:need|require)|bhej(?:o|na|\s*do|iye)?|bata(?:o|na|\s*do|iye)|de\s*do)\b")
OTP = r"\botps?\b|one[\s-]*time\s*pass(?:word|code)|\b(?:\d|four|six)[\s-]*digit\s+(?:\w+\s+)?code\b|\bverification\s+code\b"
PAY = r"\b(?:pay(?:ing)?|transfer(?:ring)?|deposit(?:ing)?|remit(?:ting)?|send(?:ing)?)\b"
UPI_ID = r"(?<![\w.+-])[\w.-]{2,}@[a-z]{2,}\b(?!\.[a-z]|[\w-]*\.)"
HOW_TO_PAY = UPI_ID + r"|\bupi\s*(?:id)?\s*[:\-]|\b(?:g\s*pay|phone\s*pe|paytm)\b|\butr\b|\bpay\s+(?:on|to|via|through|using)\b|payment\s+(?:link|screenshot)"
NEVER = r"\b(?:never|do\s*n[o']?t|don[’']t|not|no\s+one|nobody)\b[\w\s,’']{0,30}"

# "If anyone asks you for a fee, report it": a warning about scams, not a demand. No comma may sit before the fee.
WARNING = (r"(?i)\b(?:if\s+(?:any|some)\s*(?:one|body)|any\s*(?:one|body|\s+person)|beware|fraudsters?|scammers?|impost[eo]rs?)\b[^.,]{0,50}"
           r"\b(?:ask|demand|charg|collect|request|seek)\w*[^.,]{0,45}$|"
           r"\b(?:pose|posing|pretend\w*|impersonat\w*|fraudulent\w*)\b[^.]{0,80}\b(?:ask|demand|charg|collect|request|seek)\w*[^.]{0,60}$")
# A penalty for leaving a job early is a contract term, not a fee to be hired.
LEAVING = r"(?i)\bif\s+you\s+(?:leave|resign|quit|exit)\b|\bliable\s+to\s+(?:re)?pay\b"
# A statutory fee that goes to an institute or university, with no amount and no way to pay in the offer.
INSTITUTE = r"(?i)\b(?:institute|university|college|board)['’]s?\s+(?:own\s+)?$"
EMPLOYER = r"(?:we|us|(?:the\s+|our\s+)?(?:company|employer|bank|client|firm|organi[sz]ation))"
EMPLOYER_PAYS_BEFORE = r"(?i)\b" + EMPLOYER + r"\s+(?:(?:will|shall|fully|do|also|usually)\s+)*(?:bears?|covers?|pays?|reimburses?)\s+(?:for\s+)?(?:(?:the|your|all|any)\s+)*$"
EMPLOYER_PAYS_AFTER = (r"(?i)^\s*(?:of\s+)?(?:" + MONEY + r")?\s*(?:is|are|will\s+be|shall\s+be)?\s*(?:fully\s+)?"
                       r"(?:paid|borne|covered|met)\s+(?:\w+\s+)?by\s+" + EMPLOYER + r"\b")
YOU_PAY = r"(?i)\byou\b[^.]{0,20}\bpay\b|\b(?:kindly|please|must|to\s+be)\s+(?:pay|paid)\b|^\s*pay\b|,\s*pay\b"


def sentences(text: str) -> list[str]:
    text = re.sub(r"(?i)\brs\.\s*", "Rs ", text)
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n{1,}|;", text) if s.strip()]


def _fee(s: str) -> bool:
    if re.search(LEAVING, s):
        return False
    has_money = re.search(MONEY, s, re.I)
    fee = re.search(FEE, s, re.I)
    if fee:
        denied = re.search(r"(?i)\b(?:no|never|not|without|zero|don['’]t|doesn['’]t)\b[\w\s,/'’]{0,40}$", s[:fee.start()]) \
            or re.search(r"(?i)\b(?:no|zero|without\s+any)\s*$", s[:fee.start()])
        # "No worries, pay the registration fee of Rs 500" is still a demand
        settled = re.search(r"(?i)^[^.;]{0,25}\balready\s+paid\b", s[fee.end():]) and not re.search(r"(?i)\bpay\b", s)
        warning = re.search(WARNING, s[:fee.start()])
        employer = re.search(EMPLOYER_PAYS_BEFORE, s[:fee.start()]) or re.search(EMPLOYER_PAYS_AFTER, s[fee.end():])
        institute = re.search(INSTITUTE, s[:fee.start()]) and not has_money and not re.search(HOW_TO_PAY, s, re.I)
        if settled or warning or institute or (employer and not re.search(YOU_PAY, s)):
            return False
        if not denied or (has_money and re.search(r"(?i)\b(?:pay|transfer|deposit|remit|send)\b", s)):
            return True
    if re.search(r"(?i)\b(?:uniform|gate\s*pass|id\s*card|kit|laptop|token|advance)\b[^.\n]{0,15}\b[\d,]{3,}[^.\n]{0,15}\bto\s+be\s+(?:paid|submitted|deposited)", s):
        return True
    if re.search(r"(?i)(?:" + MONEY + r"|\b\d+(?:\.\d+)?\s*(?:k|l|lakhs?)\b|\b\d{3,}\s+(?:token|advance|rupaye?|rupees))[^.\n]{0,25}"
                 r"\b(?:lagega|lagenge|dena\s+(?:hoga|padega)|jama\s+kar\w*|bhej\s*(?:o|na|do|iye)|baa?ki)\b", s):
        return True
    pay = re.search("(?i)" + PAY + r"[^.\n]{0,45}?(?:" + MONEY + ")", s)
    if pay and not re.search(SALARY, s):
        before = s[:pay.start()]
        if re.search(WARNING, before) or re.search(r"(?i)\bbills?\b", pay[0]) or \
                re.search(r"(?i)(?:\bnot|\bnever|n['’]t)\s+(?:be\s+)?(?:(?:asked|required|need(?:ed)?|have|expected)\s+to\s+)?$", before) or \
                re.search(r"(?i)\bwe\s+(?:also\s+)?(?:provide|offer|give|cover)\b[^.,]{0,40}\band\s+(?:also\s+)?$", before):
            return False
        return not re.search(r"(?i)\b(?:we|company|they)(?:['’]ll|['’]re)?\s+(?:will|shall|are|do|also|usually)?\s*$|\bwill\s+(?:be\s+)?$", s[:pay.start()])
    return False


def _asks_for(s: str, thing: str) -> bool:
    if not re.search(thing, s, re.I):
        return False
    demand = re.search(ASK, s, re.I)
    return bool(demand) and not re.search(NEVER + r"$", s[:demand.start()], re.I)


def _otp(text: str) -> str | None:
    """The code and the request for it are often in two different sentences."""
    parts = sentences(text)
    if not any(re.search(OTP, s, re.I) for s in parts):
        return None
    for s in parts:
        if not re.search(OTP + r"|\b(?:that|the|this)\s+code\b", s, re.I):
            continue
        if any(not re.search(NEVER + "$", s[:m.start()], re.I) and not re.search(WARNING, s[:m.start()]) for m in re.finditer(SHARE, s, re.I)):
            return s
    return None


def _first(text: str, pattern: str, unless: str = r"(?!)") -> str | None:
    return next((s for s in sentences(text) if re.search(pattern, s, re.I) and not re.search(unless, s, re.I)), None)


def _fee_with_payee(text: str) -> str | None:
    """Any fee counts, whatever it is called, when the offer also says where to send the money."""
    to_upi = _first(text, PAY + r"[^\n]{0,40}?" + UPI_ID, r"\bwe(?:['’]ll|\s+will|\s+shall)\s+(?:pay|transfer|send)")
    if to_upi:
        return to_upi
    if re.search(HOW_TO_PAY, text, re.I):
        return _first(text, r"\b(?:fees?|charges?|deposit)\b[^.\n]{0,20}(?:" + MONEY + ")",
                      r"\b(?:no|never|not|without|zero)\b[^.\n]{0,25}\b(?:fees?|charges?|deposit)\b|already\s+paid")
    return None


def _card(text: str) -> str | None:
    if not re.search(SHARE + r"|\bupload\b", text, re.I):
        return None
    return _first(text, r"\b(?:atm|debit|credit)\s*card\b[^.\n]{0,20}\b(?:photo|pic|number|no|front|back|details|copy|cvv)\b|\bcvv\b",
                  r"\b(?:never|do\s*n[o']t|don[’']t|not)\b")


def _mule(text: str) -> str | None:
    account = r"\b(?:your|ur|own|personal)\s+(?:\w+\s+)?(?:account|a/c|acct)"
    return _first(text, account + r"[^.\n]{0,80}\b(?:forward|transfer|send|withdraw)\b[^.\n]{0,25}\b(?:rest|remaining|balance)\b|"
                  + account + r"[^.\n]{0,60}\bkeep\b[^.\n]{0,12}%", r"\b(?:never|beware)\b")


def _task(text: str) -> str | None:
    paid = _first(text, r"\bpre-?paid\s+tasks?\b|\b(?:put|invest|deposit)\s+(?:₹|rs\.?\s*)?\d+[^.\n]{0,15}\bget\s+(?:back\s+)?(?:₹|rs\.?\s*)?\d+",
                  r"\b(?:never|beware)\b")
    if paid:
        return paid
    topup = _first(text, r"\b(?:top\s*-?up|recharge)\b[^.\n]{0,40}\b(?:difference|balance|wallet|account)\b", r"\b(?:never|beware|we\s+will|we['’]ll)\b")
    if topup and re.search(r"(?i)\b(?:commission|ratings?|tasks?|orders?|withdraw)\b", text):
        return topup
    if re.search(r"(?i)(?:per|1|each|every)\s+(?:like|task|review|rating)\b|\bdaily\s+(?:earning|income)|\bearn\b", text):
        return _first(text, r"\b(?:like|rate|review|subscribe)\b[^.\n]{0,30}\b(?:videos?|hotels?|products?|channels?|reels?)\b[^.\n]{0,40}"
                            r"\b(?:screenshot|earn|per\s+(?:like|task|review))")
    return None


def _remote(text: str) -> str | None:
    """Screen-sharing apps let a stranger operate the student's banking app."""
    return _first(text, r"\b(?:any\s*desk|team\s*viewer|quick\s*support|rust\s*desk|screen[\s-]*shar(?:e|ing)\s+app)\b",
                  r"\b(?:never|do\s*n[o']t|don[’']t|not|beware)\b")


WHOLE = [
    ("remote", "Asks you to give someone control of your phone or laptop", _remote),
    ("fee", "Asks you to pay money to get the job", _fee_with_payee),
    ("otp", "Asks for an OTP", _otp),
    ("card", "Asks for your bank card details", _card),
    ("mule", "Wants to move other people's money through your bank account", _mule),
    ("task", "Matches the \"easy online task\" scam", _task),
    ("backdoor", "Offers a job through a \"backdoor\"",
     lambda t: _first(t, r"\bback\s*-?door\b[^.\n]{0,20}\b(?:entry|job|joining|placement|offer|hiring)",
                      r"\b(?:never|no|not|beware|avoid|against)\b")),
]
HARD = [
    ("fee", "Asks you to pay money to get the job", _fee),
    ("pin", "Asks for your UPI PIN", lambda s: _asks_for(s, r"\b(?:upi|atm)?\s*pin\b(?!\s*code)")),
    ("receive", "Asks you to pay or approve a request to receive money",
     lambda s: bool(re.search(r"(?i)\b(?:pay|scan|approve|accept|enter)\b[^.\n]{0,60}\bto\s+(?:receive|get|claim)\b[^.\n]{0,30}"
                              r"\b(?:money|refund|salary|stipend|amount|payment|cashback)\b", s))),
]


def hard_rules(text: str) -> list[dict]:
    hits = []
    for s in sentences(text):
        for code, title, test in HARD:
            if test(s) and not any(h["rule"] == code for h in hits):
                hits.append({"rule": code, "title": title, "quote": s[:300]})
    for code, title, find in WHOLE:
        quote = None if any(h["rule"] == code for h in hits) else find(text)
        if quote:
            hits.append({"rule": code, "title": title, "quote": quote[:300]})
    return hits
