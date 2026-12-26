from collections import Counter

import pytest

from api.prompts import DraftSettings
from evaluation.quality import (
    CRITERIA,
    load_cases,
    masked_order,
    paired,
    parse_verdict,
    reading,
    second_verdicts,
)
from evaluation.run import load
from evaluation.run import load_cases as first_cases


def test_twenty_distinct_requests():
    cases = load_cases()
    settings = [DraftSettings(**c["settings"]) for c in cases]
    assert len({c["id"] for c in cases}) == len(cases) == 20
    assert set(Counter(s.message_type for s in settings).values()) == {5}
    assert Counter(s.language for s in settings) == {"fr": 11, "en": 9}
    assert not {s.goal for s in settings} & {
        c["settings"]["goal"] for c in first_cases()
    }


def test_verdict_must_give_the_three_scores():
    good = 'Voici : {"fidele": 2, "demande": 1, "envoyable": 0, "raison": "ok"}'
    assert parse_verdict(good)["demande"] == 1
    assert parse_verdict('{"fidele": 2, "demande": 3, "envoyable": 0}') is None
    assert parse_verdict("pas de JSON") is None


def test_masked_numbers_lead_back_to_the_right_text():
    order = masked_order(40)
    assert sorted(order) == list(range(40))
    numbered = {str(n): {"note": i} for n, i in enumerate(order, start=1)}
    verdicts = second_verdicts([{}] * 40, {"verdicts": numbered})
    assert [v["note"] for v in verdicts] == list(range(40))


def test_paired_gap():
    result = paired([2, 2, 2, 1], [1, 1, 1, 2])
    assert result["gap"] == pytest.approx(0.5)
    assert (result["better"], result["same"], result["worse"]) == (3, 0, 1)
    flat = {name: {"low": 0, "high": 0} for name in CRITERIA}
    assert reading(flat) == "aucun écart établi"
    assert "moins bien" in reading(flat | {"demande": {"low": -1, "high": -0.1}})


def test_published_results_are_complete():
    texts = load("quality_texts.json")["texts"]
    judged = load("quality_judge.json")["verdicts"]
    second = second_verdicts(texts, load("quality_second_judge.json"))
    assert len(texts) == len(judged) == len(second) == 40
    for verdict in [*judged, *second]:
        assert all(verdict[name] in (0, 1, 2) for name in CRITERIA)
