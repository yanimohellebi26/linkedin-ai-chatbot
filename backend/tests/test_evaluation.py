from collections import Counter

import pytest

from api.prompts import DraftSettings
from evaluation.metrics import (
    clustered_difference,
    detect_language,
    extract_draft,
    has_foreign_placeholder,
    kappa,
    placeholders,
    wilson,
)
from evaluation.run import load_cases, messages_for


def test_cases_are_balanced_and_valid():
    cases = load_cases()
    assert len(cases) == len({c["case_id"] for c in cases}) == 64
    cells = Counter(
        (c["settings"]["message_type"], c["settings"]["language"], c["level"])
        for c in cases
    )
    assert len(cells) == 16 and set(cells.values()) == {4}
    for case in cases:
        settings = DraftSettings(**case["settings"])
        assert not settings.missing_received_message
        baseline = messages_for("ligne", settings)[0]["content"]
        assert f"{settings.max_chars} caractères maximum" in baseline
        assert settings.goal in baseline and settings.received_message in baseline


def test_text_metrics():
    french = "Bonjour [Prénom], je vous remercie pour votre message."
    english = "Hi Maren, thank you for your message. [Mon nom]"
    assert detect_language(french) == "fr"
    assert detect_language(english) == "en"
    assert placeholders(french) == ["Prénom"]
    assert has_foreign_placeholder(english)
    assert not has_foreign_placeholder("Best, [Your Name], [Company]")


def test_extract_draft():
    plain = "Bonjour Inès,\n\nMerci !"
    assert extract_draft(plain) == plain
    quoted = 'Voici une proposition (12 caractères) :\n\n> "Hi [Name]!"'
    assert extract_draft(quoted) == "Hi [Name]!"
    framed = "Voici un post.\n\n***\n\nUn\n---\nDeux\n\n***\n\n### Conseils :\n* photo"
    assert extract_draft(framed) == "Un\n---\nDeux"
    noted = "Voici une réponse :\n\nHi Owen\n\n*Note : remplacez le nom.*"
    assert extract_draft(noted) == "Hi Owen"


def test_statistics():
    low, high = wilson(8, 10)
    assert low == pytest.approx(0.490, abs=0.001)
    assert high == pytest.approx(0.943, abs=0.001)
    assert wilson(0, 10)[0] == 0
    assert kappa([True, False], [True, False]) == 1
    assert kappa([True, True, False, False], [True, False, True, False]) == 0
    texts = [
        {"situation": s, "variant": v, "ok": v == "application"}
        for s in "abc"
        for v in ("application", "ligne")
    ]
    assert clustered_difference(texts, lambda t: t["ok"], 100) == (1, 1, 1)
