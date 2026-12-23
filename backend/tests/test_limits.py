import pytest
from fastapi.testclient import TestClient

from api.limits import DAY, HOUR, CallLimiter, LimitReached
from api.main import app, get_limiter, get_llm


class Clock:
    now = 0.0

    def __call__(self):
        return self.now


def test_hourly_limit_is_per_visitor_and_slides():
    clock = Clock()
    limiter = CallLimiter(per_hour=2, clock=clock)
    limiter.hit("a")
    clock.now = 100
    limiter.hit("a")
    limiter.hit("b")
    with pytest.raises(LimitReached) as exc:
        limiter.hit("a")
    assert exc.value.retry_after == HOUR - 100 + 1
    clock.now = HOUR + 1
    limiter.hit("a")


def test_daily_limit_covers_all_visitors():
    clock = Clock()
    limiter = CallLimiter(per_day=2, clock=clock)
    limiter.hit("a")
    limiter.hit("b")
    with pytest.raises(LimitReached):
        limiter.hit("c")
    clock.now = DAY + 1
    limiter.hit("c")


def test_no_limit_by_default():
    limiter = CallLimiter()
    for _ in range(200):
        limiter.hit("a")


def test_chat_answers_429_without_calling_the_model():
    calls = []

    class FakeLLM:
        model = "fake"

        def complete(self, messages):
            calls.append(messages)
            return "Bonjour"

    limiter = CallLimiter(per_hour=1)
    app.dependency_overrides[get_llm] = FakeLLM
    app.dependency_overrides[get_limiter] = lambda: limiter
    try:
        client = TestClient(app)
        body = {"messages": [{"role": "user", "content": "Écris"}]}
        assert client.post("/api/chat", json=body).status_code == 200
        refused = client.post("/api/chat", json=body)
    finally:
        app.dependency_overrides.clear()
    assert refused.status_code == 429
    assert int(refused.headers["Retry-After"]) > 0
    assert "Réessayez" in refused.json()["detail"]
    assert len(calls) == 1
