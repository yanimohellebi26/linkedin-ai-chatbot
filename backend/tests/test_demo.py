"""La démo publique rejoue un fichier : il doit rester fidèle au code."""

import json
from pathlib import Path

from api.prompts import MESSAGE_TYPES, DraftSettings, build_system_prompt, options

ROOT = Path(__file__).resolve().parents[2]
RECORDING = json.loads(
    (ROOT / "frontend/src/demo/recordings.json").read_text(encoding="utf-8")
)
SCENARIOS = json.loads(
    (ROOT / "backend/demo/scenarios.json").read_text(encoding="utf-8")
)


def test_recording_matches_scenarios_and_current_prompt():
    assert RECORDING["options"] == options()
    assert [s["id"] for s in RECORDING["scenarios"]] == [s["id"] for s in SCENARIOS]
    for recorded, scenario in zip(RECORDING["scenarios"], SCENARIOS, strict=True):
        settings = DraftSettings(**scenario["settings"])
        assert recorded["settings"] == settings.model_dump()
        assert recorded["system_prompt"] == build_system_prompt(settings)
        requests = [turn["request"] for turn in recorded["turns"]]
        assert requests[1:] == scenario["refinements"]


def test_recording_covers_all_types_with_a_refinement():
    types = {s["settings"]["message_type"] for s in RECORDING["scenarios"]}
    assert types == set(MESSAGE_TYPES)
    for scenario in RECORDING["scenarios"]:
        assert len(scenario["turns"]) >= 2
        for turn in scenario["turns"]:
            assert turn["reply"]
            assert turn["chars"] == len(turn["reply"])
            assert turn["within_limit"] == (turn["chars"] <= turn["max_chars"])


def test_vercel_uses_the_versions_tested_here():
    def pins(name):
        lines = (ROOT / name).read_text(encoding="utf-8").splitlines()
        return {line for line in lines if line and not line.startswith(("#", "-r"))}

    vercel = pins("api/requirements.txt")
    assert vercel and all("==" in pin for pin in vercel)
    assert vercel <= pins("backend/requirements.txt")
