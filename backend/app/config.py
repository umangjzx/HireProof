import os
from pathlib import Path

from dotenv import load_dotenv

BASE = Path(__file__).resolve().parent.parent
load_dotenv(BASE / ".env")

DATABASE_URL = os.getenv("DATABASE_URL") or f"sqlite:///{(BASE / 'hireproof.db').as_posix()}"
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "ollama")  # "ollama", "azure", "openrouter" or "none"
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:latest")
# Azure and OpenRouter are outside companies: with either one, offer text leaves this computer.
AZURE_AI_URL = os.getenv("AZURE_AI_URL", "").rstrip("/")  # like https://NAME.openai.azure.com
AZURE_AI_KEY = os.getenv("AZURE_AI_KEY", "")
AZURE_AI_MODEL = os.getenv("AZURE_AI_MODEL", "gpt-4.1-mini")  # the deployment name
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "openai/gpt-oss-120b")
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "45"))
STAFF_TOKEN = os.getenv("STAFF_TOKEN", "")  # empty = portal switched off
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
TESSERACT_CMD = os.getenv("TESSERACT_CMD", "")
MAX_UPLOAD = 10 * 1024 * 1024
MAX_TEXT = 20_000

# Usage limits. 0 = no limit, which suits your own computer. deploy/compose.yml sets them for a public server.
SCANS_PER_HOUR = int(os.getenv("SCANS_PER_HOUR", "0"))  # per network address, counting re-checks
SCANS_PER_DAY = int(os.getenv("SCANS_PER_DAY", "0"))  # everyone together
REPORTS_PER_HOUR = int(os.getenv("REPORTS_PER_HOUR", "0"))  # per network address
WRONG_LOGINS = int(os.getenv("WRONG_LOGINS", "10"))  # per network address in 15 minutes
MAX_RUNNING = int(os.getenv("MAX_RUNNING", "2"))  # offers investigated at the same time
MAX_WAITING = int(os.getenv("MAX_WAITING", "10"))  # more than this are asked to come back later
TRUST_PROXY = os.getenv("TRUST_PROXY", "") == "1"  # only when our own web server sets X-Real-IP
