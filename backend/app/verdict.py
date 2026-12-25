"""Turns evidence into a verdict, in plain code.

The AI reader's scam opinion alone gives Verify. Together with any other warning it gives
Do Not Pay. It can never make an offer Safe or cancel a warning.
"""

LABEL = {"do_not_pay": "Do Not Pay", "verify": "Verify", "safe": "Safe"}


def decide(evidence: list[dict]) -> str:
    red = [e for e in evidence if e["level"] == "red"]
    if any(e["data"].get("rule") for e in red) or len(red) >= 2:
        return "do_not_pay"
    if any(e["data"].get("ai") for e in red) and any(e["level"] == "amber" for e in evidence):
        return "do_not_pay"
    levels = {e["level"] for e in evidence}
    site = next((e["data"] for e in evidence if e["check"] == "company.official_site"), {})
    sender_ok = any(e["check"] == "company.domain_match" and e["level"] == "good" and e["title"].startswith("Sender") for e in evidence)
    money_ok = any(e["check"] == "financial.money" and e["level"] == "good" for e in evidence)
    checked = {e["check"] for e in evidence} >= {"threat.scam_graph", "authenticity.consistency", "recruiter.identity"}
    if not levels & {"red", "amber"} and site.get("independent") and sender_ok and money_ok and checked:
        return "safe"
    return "verify"


def skeptic(evidence: list[dict], verdict: str) -> dict:
    """Argue against the verdict: does it survive losing any single piece of evidence?"""
    fragile = [e["title"] for i, e in enumerate(evidence)
               if e["level"] in ("red", "amber") and decide(evidence[:i] + evidence[i + 1:]) != verdict]
    note = {"safe": "A sender address in pasted text can be forged, so confirm it in your mail app.",
            "verify": "Missing proof is not proof of fraud. A genuine small company can look like this.",
            "do_not_pay": "Even if the company is real, someone may be using its name."}[verdict]
    return {"holds_up": not fragile, "depends_on": fragile[:3], "note": note}


def confidence(evidence: list[dict], verdict: str, review: dict) -> dict:
    """Based on how many questions were settled, never on a model's own opinion."""
    topics = {"company": "company.official_site", "sender": "company.domain_match", "money": "financial.money",
              "recruiter": "recruiter.identity", "history": "threat.scam_graph"}
    settled = [t for t, c in topics.items() if any(e["check"] == c and e["level"] != "unknown" for e in evidence)]
    if verdict == "do_not_pay" and (any(e["data"].get("rule") for e in evidence) or review["holds_up"]):
        level = "high"
    else:
        level = "medium" if len(settled) >= 4 else "low"
    return {"level": level, "settled": len(settled), "of": len(topics)}


def questions(claims: dict, answers: dict, evidence: list[dict]) -> list[dict]:
    out = []
    if not claims["company"] and "company" not in answers:
        out.append({"key": "company", "ask": "Which company does the offer say it is from?"})
    elif any(e["check"] == "company.official_site" and e["level"] == "unknown" for e in evidence) and "official_website" not in answers:
        out.append({"key": "official_website", "ask": "What is the company's official website? Search for it yourself. Do not copy it from the offer."})
    if not claims["emails"] and "sender_email" not in answers:
        out.append({"key": "sender_email", "ask": "Which email address did this come from? Leave blank if it was not an email."})
    if claims["upi"] and "payee_name" not in answers:
        out.append({"key": "payee_name", "ask": "What payee name does your UPI app show before the PIN screen? Do not pay to find out."})
    return out


def advice(verdict: str, claims: dict, evidence: list[dict]) -> dict:
    company = claims["company"] or "your company"
    if verdict == "do_not_pay":
        steps = ["Do not pay, and do not share an OTP, PIN or ID documents.",
                 "Contact the company using its official website, not the contacts in this offer.",
                 "Report this offer to your placement cell so other students are warned."]
    elif verdict == "verify":
        steps = ["Do not pay or send documents yet.", "Send the reply below and wait for a company-domain email.",
                 "Find the role on the official careers page yourself."]
    else:
        steps = ["Open your mail app and confirm the real sender address.", "Check the role on the official careers page.",
                 "Share ID documents only after a signed offer, through the company's own system."]
    reply = (f"Thank you for the offer. Before I continue, please share the official careers page link for this role at {company} "
             "and write to me from your company-domain email address. I will not make any payment or share an OTP as part of hiring.")
    site = next((e["data"].get("site") for e in evidence if e["check"] == "company.official_site"), None)
    email = {"to_hint": f"Use a contact listed on {site}" if site else "Use a contact from the company's official website",
             "subject": "Please confirm a job offer sent in your company's name",
             "body": f"Hello,\n\nI received an offer for the role of {claims['role'] or 'an internship/job'} in the name of {company}"
                     + (f" from {', '.join(claims['emails'][:2])}" if claims["emails"] else "")
                     + ".\n\nCould you confirm whether your company sent it?\n\nThank you."}
    return {"next_steps": steps, "safe_reply": reply, "verification_email_draft": email,
            "questions_to_ask": ["What is the official careers page link for this role?", "Can you write from your company-domain email?",
                                 "Who will be my manager, and can I speak to them on a scheduled call?", "Why is any payment needed?"],
            "if_already_shared": ["Call 1930 (national cybercrime helpline) straight away.", "File a complaint at https://cybercrime.gov.in.",
                                  "Tell your bank or UPI app and ask them to block or dispute the payment.",
                                  "Change any password or PIN you shared, and keep screenshots as evidence."]}
