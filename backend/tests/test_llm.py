from types import SimpleNamespace

import pytest
from openai import OpenAIError

from api.llm import DEFAULT_MODEL, LLMConfig, LLMError, LLMNotConfigured, OpenAIChat


def test_config_from_env_defaults(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setenv("OPENAI_BASE_URL", "")
    monkeypatch.delenv("OPENAI_MODEL", raising=False)
    config = LLMConfig.from_env()
    assert config == LLMConfig(api_key=None, model=DEFAULT_MODEL, base_url=None)
    assert not config.configured


def test_client_requires_api_key():
    with pytest.raises(LLMNotConfigured):
        OpenAIChat(LLMConfig(api_key=None, model="m", base_url=None))


def _client_with(create):
    llm = OpenAIChat(LLMConfig(api_key="sk-test", model="m", base_url=None))
    llm._client = SimpleNamespace(
        chat=SimpleNamespace(completions=SimpleNamespace(create=create))
    )
    return llm


def test_complete_returns_stripped_content():
    received = {}

    def create(**kwargs):
        received.update(kwargs)
        message = SimpleNamespace(content="  Bonjour !\n")
        return SimpleNamespace(choices=[SimpleNamespace(message=message)])

    llm = _client_with(create)
    messages = [{"role": "user", "content": "Salut"}]
    assert llm.complete(messages) == "Bonjour !"
    assert received["model"] == "m"
    assert received["messages"] == messages


def test_complete_wraps_sdk_errors():
    def create(**kwargs):
        raise OpenAIError("clé invalide")

    with pytest.raises(LLMError, match="clé invalide"):
        _client_with(create).complete([{"role": "user", "content": "Salut"}])
