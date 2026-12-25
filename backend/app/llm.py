"""One small interface to the language model.

The model reads the offer, chooses the next check and gives an opinion that counts as
one warning and never makes an offer Safe. Code decides the verdict, so every caller must work when this returns None.
To add another provider, handle it in ask_json().
"""
import json
import logging

import httpx

from . import config

log = logging.getLogger("hireproof.llm")
# Shared so connections are reused.
_http = httpx.Client(timeout=config.LLM_TIMEOUT)


def ask_json(system: str, user: str, schema: dict, max_tokens: int = 200) -> dict | None:
    if config.LLM_PROVIDER != "ollama":
        return None
    body = {
        "model": config.OLLAMA_MODEL,
        "stream": False,
        "format": schema,
        "keep_alive": "30m",
        "options": {"temperature": 0, "num_predict": max_tokens},
        "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
    }
    try:
        r = _http.post(f"{config.OLLAMA_URL}/api/chat", json=body)
        r.raise_for_status()
        out = json.loads(r.json()["message"]["content"])
        return out if isinstance(out, dict) else None
    except (httpx.HTTPError, KeyError, ValueError) as e:
        log.warning("model unavailable, using rules instead: %s", type(e).__name__)
        return None
