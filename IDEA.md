# HireProof

**An agentic AI that investigates a job or internship offer before a student pays or shares documents.**

> A real company never charges you to hire you.

## Problem

Offers arrive on WhatsApp, LinkedIn, Telegram and email. Scammers copy logos and offer letters, then push for a fee, Aadhaar/PAN, an OTP or a biometric scan, under a deadline. First-time job seekers often pay first and check later.

Tools that check a message or an offer letter for scam signals already exist. They mostly judge **how the offer looks**. A well-written scam looks fine.

**Our idea: don't judge the message, investigate the claim.**

## 1. Offer Scanner

The student can:

- Paste offer text or a recruiter's email
- Upload a PDF offer letter, screenshot, UPI QR or voice note
- Paste a LinkedIn profile URL (we do not scrape it; we ask for a screenshot of the profile)

Extracted: company, role, salary, contact details, links, payment instructions, documents requested and deadline.

## 2. Multi-Agent Verification Engine

A **Supervisor Agent** plans the investigation. It lists the claims in the offer, picks which agent checks each unproven one, asks the student for missing proof, digs further when findings conflict, and makes the final decision.

| Agent | Question it answers | Tools |
|---|---|---|
| Company Verification | Is the company real, and is this its domain? | Web search, domain age (RDAP), official site, MCA data, GSTIN where available, careers page |
| Recruiter Verification | Does this person and channel belong to the company? | Email domain, email headers (SPF/DKIM/DMARC), official contact pages, student screenshots |
| Financial Scam Detection | Is money or sensitive data being taken? | Fee detection, QR decode, payee name shown in the student's UPI app, OTP/Aadhaar/bank requests |
| Offer Authenticity | Is the offer itself consistent? | Salary and role sanity, contradictions, copied templates, PDF metadata, role posted on careers page |
| Threat Intelligence | Has this been seen before? | Scam graph, RAG over advisories and known patterns |

Supporting steps: an extractor (OCR, speech-to-text), and a skeptic that argues the opposite verdict to catch mistakes.

**Example:** the sender domain is 9 days old → the Supervisor finds the real company's domain → sees a near-identical spelling → checks the real careers page for the role → drafts an email to the company's official HR → the student approves it → the case stays open until the reply.

**Safety floor (plain code, not the LLM):** fee to get hired, request for OTP or UPI PIN, or "pay to receive money" → **Do Not Pay**. No model output or text inside the offer can override it. The AI reader's own scam opinion alone gives **Verify**; together with another warning it gives **Do Not Pay**. It can never make an offer **Safe** or cancel a warning.

## 3. Evidence and Risk Analysis

Every agent returns evidence, not opinion:

- What was checked, what was found, the source and the time
- Result: supports, contradicts, or **could not check**

Confidence (high, medium, low) comes from how many claims were checked against independent sources, not from the model's own feeling.

## 4. Decision and Evidence Report

| Outcome | Meaning |
|---|---|
| **Safe** | No major red flags found. Verification is not a guarantee. |
| **Verify** | Evidence is missing or something is inconsistent. |
| **Do Not Pay** | Strong evidence of fraud or a dangerous request. |

The report shows exact reasons highlighted on the original offer, evidence sources, confidence and next steps.

## 5. AI Safety Assistant

- Explains why an offer is suspicious, in the student's language
- Writes a safe reply to the recruiter
- Suggests questions to ask
- Explains safe document sharing (share late, mask Aadhaar, watermark copies)
- **If money or information was already shared:** call 1930, file at cybercrime.gov.in, contact the bank, and use a pre-filled timeline and evidence pack

Suspicious calls, SMS or WhatsApp messages can also be reported through Chakshu on [Sanchar Saathi](https://sancharsaathi.gov.in/sfc/).

## 6. College Placement Cell Portal

- Students submit suspicious offers
- Staff view reported companies and recruiters
- Staff review scam patterns affecting students
- Staff verify opportunities before circulating them
- Each report has a status: New → Under review → Confirmed scam / Cleared

## 7. Threat Intelligence Dashboard

- Total offers scanned
- Safe, Verify and Do Not Pay counts
- Most common scam techniques
- Frequently reported domains, UPI IDs and phone numbers
- Emerging internship scam patterns

UPI IDs and phone numbers are visible to placement staff only, and stay labelled "reported" until reviewed.

## Standout features

- **Ask the real company**, using a contact we find ourselves, never one given in the offer
- **Scam graph:** one report warns every student who later meets the same UPI ID, phone, domain or template
- **Pause screen:** "You are about to send ₹2,499 to a person, not to the company."
- **Later reach:** WhatsApp bot, Android share button, browser extension, scam drills

## Honest limits (judges will ask)

| Question | Answer |
|---|---|
| Can you verify a UPI payee from a QR? | Not from the QR alone: its name field is set by whoever made it. We ask for the name the UPI app shows before PIN entry. |
| Do you scrape LinkedIn? | No. We use what the student shares and public official pages. |
| The company is registered, so is the offer real? | No. Impersonating real companies is the point of the scam. |
| Can a scammer's PDF trick the LLM? | Offer content is treated as data, and the hard rules run in code. |
| Is opening scam links risky? | Links open in an isolated sandbox with internal addresses blocked. |
| What about privacy? | Redact Aadhaar, PAN and bank numbers before any model call. Delete uploads by default. Design for India's DPDP Act. |
| False accusations? | Reports are reviewed, with an appeal route. |

## Tech stack

Next.js (installable PWA) · FastAPI · LangGraph · vision-capable LLM plus OCR and QR decoding · PostgreSQL with pgvector · Redis queue for long checks · Docker

## Build plan

1. **Demo version:** scanner (text, PDF, screenshot, QR) → Supervisor with Company, Financial and Authenticity agents → hard rules → evidence report → safe reply → submit to placement portal
2. **Next:** Recruiter and Threat Intelligence agents, scam graph, dashboard, Indian languages
3. **Later:** WhatsApp bot, browser extension, voice, multi-college network

## Proof it works

On a labelled, anonymised set of real and fake offers, report: scams caught, scams wrongly marked **Safe** (most important), genuine offers wrongly blocked, time to verdict, and the same test against a single plain LLM prompt.

## Demo (3 minutes)

1. A convincing offer letter. Ask the room: "Would you pay?"
2. Forward it. The investigation appears step by step.
3. It finds the lookalike domain and the personal payee: **Do Not Pay**.
4. A second student submits a different message with the same UPI ID and is warned at once.
5. Close: *"A real company hires you. It never charges you to be hired."*

Use an invented company and payee in the demo, not a real brand.
