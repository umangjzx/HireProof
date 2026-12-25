import json

import httpx
import pytest

from app import config, llm

SCHEMA = {"type": "object", "properties": {"verdict": {"type": "string"}}, "required": ["verdict"]}


@pytest.fixture
def openrouter(monkeypatch):
    """Use OpenRouter with a fake key and a fake connection. Returns the requests that were sent."""
    sent = []

    def use(reply):
        def handler(req):
            sent.append(req)
            if isinstance(reply, Exception):
                raise reply
            return reply
        monkeypatch.setattr(llm, "_http", httpx.Client(transport=httpx.MockTransport(handler)))
        return sent
    monkeypatch.setattr(config, "LLM_PROVIDER", "openrouter")
    monkeypatch.setattr(config, "OPENROUTER_API_KEY", "fake-key")
    return use


def answer(content):
    return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})


def test_openrouter_answer_and_privacy_settings(openrouter):
    sent = openrouter(answer('{"verdict": "safe"}'))
    assert llm.ask_json("s", "u", SCHEMA) == {"verdict": "safe"}
    body = json.loads(sent[0].content)
    assert body["provider"] == {"data_collection": "deny", "zdr": True}
    assert sent[0].headers["authorization"] == "Bearer fake-key"


@pytest.mark.parametrize("reply", [
    httpx.Response(402, json={"error": {"message": "no credit"}}), httpx.Response(429), httpx.Response(200, text="<html>"),
    httpx.Response(200, json={"error": {"message": "provider failed"}}), httpx.Response(200, json={"choices": []}),
    answer(None), answer("not json"), answer("[1]"), httpx.ConnectTimeout("slow")])
def test_openrouter_failure_falls_back_to_rules(openrouter, reply, caplog):
    openrouter(reply)
    assert llm.ask_json("s", "u", SCHEMA) is None
    assert "fake-key" not in caplog.text


def test_azure_request(openrouter, monkeypatch):
    monkeypatch.setattr(config, "LLM_PROVIDER", "azure")
    monkeypatch.setattr(config, "AZURE_AI_URL", "https://x.example")
    monkeypatch.setattr(config, "AZURE_AI_KEY", "fake-key")
    for model, thinks in (("gpt-4.1-mini", False), ("gpt-oss-120b", True)):
        monkeypatch.setattr(config, "AZURE_AI_MODEL", model)
        sent = openrouter(answer('{"verdict": "safe"}'))
        assert llm.ask_json("s", "u", SCHEMA) == {"verdict": "safe"}
        assert str(sent[-1].url) == "https://x.example/openai/v1/chat/completions"
        assert sent[-1].headers["api-key"] == "fake-key"
        assert ("reasoning_effort" in json.loads(sent[-1].content)) == thinks


def test_unknown_provider_uses_rules(monkeypatch):
    monkeypatch.setattr(config, "LLM_PROVIDER", "typo")
    assert llm.ask_json("s", "u", SCHEMA) is None
