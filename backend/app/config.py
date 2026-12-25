import os
from pathlib import Path

from dotenv import load_dotenv

BASE = Path(__file__).resolve().parent.parent
load_dotenv(BASE / ".env")

DATABASE_URL = os.getenv("DATABASE_URL") or f"sqlite:///{(BASE / 'hireproof.db').as_posix()}"
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "ollama")  # "ollama" or "none"
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:latest")
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "45"))
STAFF_TOKEN = os.getenv("STAFF_TOKEN", "")  # empty = portal switched off
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
TESSERACT_CMD = os.getenv("TESSERACT_CMD", "")
MAX_UPLOAD = 10 * 1024 * 1024
MAX_TEXT = 20_000
