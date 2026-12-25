# HireProof backend

Investigates a job or internship offer and returns **Safe**, **Verify** or **Do Not Pay**, with evidence.

## Run

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env      # then set STAFF_TOKEN
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

Try it at http://localhost:8000/docs. Needs [Tesseract](https://github.com/tesseract-ocr/tesseract) for screenshots and
[Ollama](https://ollama.com) with `llama3.2` for the AI. Without Ollama (`LLM_PROVIDER=none`) it still works, using rules to plan.

Tests: `.venv\Scripts\python -m pytest`

## How it works

`offer -> read + redact -> extract claims -> Supervisor <-> 5 agents -> skeptic + verdict (code) -> report`

| File | Job |
|---|---|
| `intake.py`, `redact.py`, `extract.py` | Read text, PDF, screenshot or QR; hide personal numbers; pull out claims |
| `rules.py` | Safety floor in plain code: fee, OTP, UPI PIN, bank card, "pay to receive", money mule, paid tasks, screen-sharing apps, backdoor jobs and a staff-confirmed scam UPI ID always mean Do Not Pay |
| `agents.py`, `tools.py` | Company, Recruiter, Financial, Authenticity and Threat agents, and their lookups |
| `graph.py` | LangGraph Supervisor: picks the next check from what was found so far |
| `verdict.py` | Verdict, confidence, skeptic review, advice |
| `store.py`, `main.py` | Database, scam graph and API |

The model reads the offer, plans, and gives an opinion. Facts it reads are used only if they appear in the offer.
Code sets the verdict: a scam opinion alone gives Verify, with any other warning it gives Do Not Pay, and it never makes an offer Safe.

## API

| Call | Purpose |
|---|---|
| `POST /api/cases` | Submit `text` and/or `file` (PDF or image) |
| `POST /api/cases/{id}/investigate` | Run the agents; streams `plan`, `evidence`, `report` events (SSE) |
| `POST /api/cases/{id}/answers` | Answer follow-up questions, then call investigate again |
| `GET /api/cases/{id}` | Saved case and report |
| `POST /api/cases/{id}/report` | Report to the placement cell |
| `GET /api/portal/reports`, `PATCH /api/portal/reports/{id}`, `GET /api/portal/dashboard` | Staff only: `Authorization: Bearer <STAFF_TOKEN>` |

## Accuracy

`eval/exam3.jsonl` is the unseen exam: 30 scams and 30 genuine offers, scored once with frozen code.

```powershell
.venv\Scripts\python eval/run_eval.py --split exam3
.venv\Scripts\python eval/run_eval.py --split exam3 --plain
.venv\Scripts\python eval/run_eval.py --split practice --show
```

| Exam 3 (unseen), 25 Dec 2026, `llama3.2` | Scams blocked | Scams marked Safe | Genuine wrongly blocked | Genuine marked Safe |
|---|---|---|---|---|
| **HireProof, now** (AI opinion needs a second warning) | **18/30** | **0/30** | **3/30** | **1/30** |
| HireProof, AI opinion can block alone | 24/30 | 0/30 | 7/30 | 1/30 |
| One plain prompt to the same model | 22/30 | 0/30 | 5/30 | 13/30 |

All other offers got Verify. We chose the second-warning rule after comparing these two rows, to block fewer genuine offers.
The plain prompt still blocks more scams; HireProof blocks fewer genuine offers and shows evidence.

Exam 2 (`exam2.jsonl`), scored once with this same rule while unseen, gave 17/30 scams blocked and 2/30 genuine wrongly blocked.
`offers.jsonl` holds 60 older offers used for tuning (30/30 and 0/30): do not quote those.
The sets are small and written by an AI. Company, domain-age and DNS lookups are simulated, and the Supervisor plans by rules in these runs.
Never read exam 2 or 3 or tune on them, or they stop being fair tests.

Other models, opinion only, on the 60 tuning offers (scams flagged, genuine wrongly flagged, seconds per offer):
`llama3.2` 24/30, 2/30, 2.2 s; `qwen2.5:7b` 26/30, 4/30, 5.0 s; `gemma3:4b` 26/30, 12/30, 3.6 s; `qwen3:4b` 30/30, 28/30, 3.6 s. `llama3.2` stays the default.

## Limits

- MCA and GSTIN are not connected; official sites come from Wikidata, so small companies usually get **Verify**.
- LinkedIn profiles are not checked, and links in offers are never opened.
- Mostly English, with a few common Hinglish phrases. Voice notes are not supported yet.
- An offer that was only partly read (Tamil, Hindi or other scripts, long PDFs, unreadable images) never gets **Safe**, but a fee demand in that part is not detected.
- Students have no login, and anyone with a case link can open that case.
- Usage limits are off by default and switched on by [`deploy/`](../deploy/README.md). They are kept in memory, so run one server process.
