"""Hide personal numbers before anything is stored or shown to a model."""
import re

_D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],
      [4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],
      [8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]]
_P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],
      [9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]]


def verhoeff_ok(num: str) -> bool:
    c = 0
    for i, ch in enumerate(reversed(num)):
        c = _D[c][_P[i % 8][int(ch)]]
    return c == 0


def _aadhaar(m: re.Match) -> str:
    digits = re.sub(r"\D", "", m[0])
    grouped = bool(re.search(r"\D", m[0]))
    return "[AADHAAR HIDDEN]" if grouped or verhoeff_ok(digits) else m[0]


def redact(text: str) -> str:
    text = re.sub(r"(?<![\d+])(?:\d{4}[ -]){3}\d{4}(?!\d)", "[CARD HIDDEN]", text)
    text = re.sub(r"(?<![\d+])[2-9]\d{3}([ -]?)\d{4}\1\d{4}(?!\d)", _aadhaar, text)
    text = re.sub(r"\b[A-Z]{5}\d{4}[A-Z]\b", "[PAN HIDDEN]", text)
    text = re.sub(r"(?i)(\b(?:a/c|account|acct)\b[^\d\n]{0,20})\d{9,18}\b", r"\1[ACCOUNT HIDDEN]", text)
    text = re.sub(r"(?i)(\b(?:otp|pin)\b\s*(?:is|:|-)?\s*)\d{4,8}\b", r"\1[CODE HIDDEN]", text)
    return text
