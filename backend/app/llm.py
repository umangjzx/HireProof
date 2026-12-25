"""One small interface to the language model.

The model reads the offer, chooses the next check and gives an opinion that counts as
one warning and never makes an offer Safe. Code decides the verdict, so every caller must work when this returns None.
To add another provider, write a function like _ollama() and add it to PROVIDERS.
"""
import json
import logging

import httpx

from . import config

log = logging.getLogger("hireproof.llm")
# Shared so connections are reused.
_http = httpx.Client(timeout=config.LLM_TIMEOUT)


def _ollama(messages: list, schema: dict, max_tokens: int) -> str:
    r = _http.post(f"{config.OLLAMA_URL}/api/chat", json={
        "model": config.OLLAMA_MODEL,
        "stream": False,
        "format": schema,
        "keep_alive": "30m",
        "options": {"temperature": 0, "num_predict": max_tokens},
        "messages": messages,
    })
    r.raise_for_status()
    return r.json()["message"]["content"]


def _strict(schema: dict) -> dict:
    """The answer format, as OpenAI-style services want it."""
    return {"type": "json_schema", "json_schema": {
        "name": "answer", "strict": True, "schema": {**schema, "additionalProperties": False}}}


def _azure(messages: list, schema: dict, max_tokens: int) -> str:
    thinks = config.AZURE_AI_MODEL.startswith("gpt-oss")  # needs room to think, or the answer is cut off
    r = _http.post(f"{config.AZURE_AI_URL}/openai/v1/chat/completions", headers={"api-key": config.AZURE_AI_KEY}, json={
        "model": config.AZURE_AI_MODEL,
        "messages": messages,
        "temperature": 0,
        "max_tokens": max_tokens + (1500 if thinks else 0),
        "response_format": _strict(schema),
        **({"reasoning_effort": "low"} if thinks else {}),
    })
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]


def _openrouter(messages: list, schema: dict, max_tokens: int) -> str:
    r = _http.post("https://openrouter.ai/api/v1/chat/completions",
                   headers={"Authorization": f"Bearer {config.OPENROUTER_API_KEY}"}, json={
        "model": config.OPENROUTER_MODEL,
        "messages": messages,
        # Models that think first need room for it, or the answer is cut off.
        "max_tokens": max_tokens + 1500,
        "reasoning": {"effort": "low"},
        "response_format": _strict(schema),
        # Only companies that neither keep the offer nor train on it. If there are none, the request fails.
        "provider": {"data_collection": "deny", "zdr": True},
    })
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"]


PROVIDERS = {"ollama": _ollama, "azure": _azure, "openrouter": _openrouter}


def ask_json(system: str, user: str, schema: dict, max_tokens: int = 200) -> dict | None:
    ask = PROVIDERS.get(config.LLM_PROVIDER)
    if ask is None:
        return None
    try:
        out = json.loads(ask([{"role": "system", "content": system}, {"role": "user", "content": user}], schema, max_tokens))
        return out if isinstance(out, dict) else None
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as e:
        code = f" {e.response.status_code}" if isinstance(e, httpx.HTTPStatusError) else ""
        log.warning("model unavailable, using rules instead: %s%s", type(e).__name__, code)
        return None
