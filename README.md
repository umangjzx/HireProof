# HireProof

**A real company hires you. It never charges you to be hired.**

HireProof checks a job or internship offer before a student pays money or shares documents.
Paste a message, or upload a PDF, screenshot or QR code. AI agents investigate the claims and return
**Safe**, **Verify** or **Do Not Pay**, with the evidence behind it.

![Do Not Pay verdict for an invented fake offer](docs/verdict.jpg)

![Red flags linked to the exact lines in the offer](docs/evidence.jpg)

## How it works

```mermaid
flowchart LR
    A[Offer: text, PDF, screenshot, QR] --> B[Read and hide ID numbers]
    B --> C[Pull out claims]
    C --> D{Supervisor}
    D <--> E[Company]
    D <--> F[Recruiter]
    D <--> G[Financial]
    D <--> H[Authenticity]
    D <--> I[Threat intelligence]
    D --> J[Skeptic and verdict]
    J --> K[Safe / Verify / Do Not Pay]
```

- **The Supervisor** picks the next check from what has been found so far.
- **Fixed safety rules** are plain code. A request for a fee, OTP, UPI PIN or card details means Do Not Pay, whatever the AI says.
- **The AI's own opinion** is only one warning. It can never make an offer Safe.
- **Reported scams** help warn the next student, through a portal for the placement cell.
- **Privacy:** by default the AI runs on the same computer as HireProof, not with an outside company, and Aadhaar, PAN and bank numbers are hidden before it reads the offer. If you switch the AI to Azure or OpenRouter, the rest of the offer text goes to an outside company, and the app tells students so. Links in offers are never opened.

## Run it

You need Python 3.13, Node.js 20.9 or newer, [Ollama](https://ollama.com) and [Tesseract](https://github.com/tesseract-ocr/tesseract) (for screenshots). The commands are for Windows PowerShell.

```powershell
git clone https://github.com/umangjzx/HireProof.git
cd HireProof
ollama pull llama3.2
```

Backend, in one terminal:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

Frontend, in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. To use the placement portal, set `STAFF_TOKEN` in `backend/.env` first.

To put a demo online, see the [Azure guide](deploy/README.md).

## Accuracy

Tested on 30 scam and 30 genuine offers that were not used to write the rules:

| | Scams blocked | Scams marked Safe | Genuine wrongly blocked |
|---|---|---|---|
| **HireProof** | 18/30 | 0/30 | 3/30 |
| One plain prompt to the same AI model | 22/30 | 0/30 | 5/30 |

The other 12 scams were marked Verify, which tells the student not to pay yet. The plain prompt blocks more scams;
HireProof wrongly blocks fewer genuine offers and shows its evidence. The test offers were written by an AI, and company
and domain lookups were simulated. One setting was chosen after comparing results on this set.
Details are in the [backend README](backend/README.md#accuracy).

## Limits

This is a working prototype, not a finished product.

- Safe means no major red flags were found. It is not a guarantee.
- There are no student accounts, privacy policy or way to delete a case yet, so online use is only for demos with made-up offers.
- It can be installed on a phone, but only once it is hosted over HTTPS ([how to try it on Android now](frontend/README.md#install-on-a-phone)).
- Small companies usually get Verify, because public directories often do not list them.
- It works best in English, with some common Hinglish phrases.

**Already paid or shared details?** In India, call **1930** or report it at [cybercrime.gov.in](https://cybercrime.gov.in).

## Built with

Next.js, React, Tailwind CSS, FastAPI, LangGraph, Ollama (`llama3.2`) or Azure AI (`gpt-4.1-mini`), SQLite, Tesseract and OpenCV.

| Folder | What is inside |
|---|---|
| [`backend/`](backend/README.md) | Agents, safety rules, API, tests and accuracy tool |
| [`frontend/`](frontend/README.md) | The web app |
| [`deploy/`](deploy/README.md) | Server setup for Azure |
| [`deck/`](deck/) and [`HireProof.pptx`](HireProof.pptx) | Pitch deck |
| [`IDEA.md`](IDEA.md) | The full idea and plan |

## Team Vision - X

Coimbatore Institute of Technology, Coimbatore

Umang Jaiswal N (team lead), Akshara K, Adithya RK, Shifana S
