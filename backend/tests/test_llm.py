import json
from types import SimpleNamespace

import httpx
import pytest
from openai import APITimeoutError, OpenAIError, RateLimitError

from api.llm import DEFAULT_MODEL, LLMConfig, LLMError, LLMNotConfigured, OpenAIChat


def test_config_from_env_defaults(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setenv("OPENAI_BASE_URL", "")
    for var in ("OPENAI_MODEL", "OPENAI_API_KEY_HEADER", "OPENAI_REASONING_EFFORT"):
        monkeypatch.delenv(var, raising=False)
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


def _response(content, finish_reason="stop"):
    message = SimpleNamespace(content=content)
    choice = SimpleNamespace(message=message, finish_reason=finish_reason)
    return SimpleNamespace(choices=[choice])


def test_complete_returns_stripped_content():
    received = {}

    def create(**kwargs):
        received.update(kwargs)
        return _response("  Bonjour !\n")

    llm = _client_with(create)
    messages = [{"role": "user", "content": "Salut"}]
    assert llm.complete(messages) == "Bonjour !"
    assert received["model"] == "m"
    assert received["messages"] == messages
    assert "reasoning_effort" not in received


REQUEST = httpx.Request("POST", "https://llm.example/v1/chat/completions")


@pytest.mark.parametrize(
    ("error", "expected"),
    [
        (OpenAIError("détail interne projects/123"), "indisponible"),
        (APITimeoutError(REQUEST), "à temps"),
        (
            RateLimitError(
                "détail interne projects/123",
                response=httpx.Response(429, request=REQUEST),
                body=None,
            ),
            "trop sollicité",
        ),
    ],
)
def test_sdk_errors_are_logged_and_replaced_by_a_plain_message(error, expected, caplog):
    def create(**kwargs):
        raise error

    with pytest.raises(LLMError, match=expected) as raised:
        _client_with(create).complete([{"role": "user", "content": "Salut"}])
    assert "projects/123" not in str(raised.value)
    assert str(error) in caplog.text


@pytest.mark.parametrize(
    ("response", "expected"),
    [
        (_response(None), "vide"),
        (_response("  \n"), "vide"),
        (_response("Bonjour Mar", "length"), "coupée"),
        (_response(None, "length"), "coupée"),
        (_response(None, "content_filter"), "bloquée"),
        (SimpleNamespace(choices=[]), "aucune réponse"),
    ],
)
def test_complete_rejects_unusable_replies(response, expected):
    llm = _client_with(lambda **kwargs: response)
    with pytest.raises(LLMError, match=expected):
        llm.complete([{"role": "user", "content": "Salut"}])


def test_vertex_style_configuration(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "cle-de-test")
    monkeypatch.setenv("OPENAI_BASE_URL", "https://llm.example/v1")
    monkeypatch.setenv("OPENAI_API_KEY_HEADER", "x-goog-api-key")
    monkeypatch.setenv("OPENAI_REASONING_EFFORT", "minimal")
    requests = []

    def handler(request):
        requests.append(request)
        message = {"role": "assistant", "content": "Bonjour"}
        choice = {"index": 0, "finish_reason": "stop", "message": message}
        return httpx.Response(200, json={"id": "1", "choices": [choice]})

    llm = OpenAIChat(LLMConfig.from_env())
    llm._client = llm._client.with_options(
        http_client=httpx.Client(transport=httpx.MockTransport(handler))
    )
    assert llm.complete([{"role": "user", "content": "Salut"}]) == "Bonjour"
    sent = requests[0]
    assert sent.headers["x-goog-api-key"] == "cle-de-test"
    assert "cle-de-test" not in sent.headers["authorization"]
    assert json.loads(sent.content)["reasoning_effort"] == "minimal"
