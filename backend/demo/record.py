"""Enregistre les réponses rejouées par la démo publique (mode relecture).

Chaque scénario de `scenarios.json` passe par le même code que l'API (prompt
système, historique, client LLM). Les réponses sont gardées telles quelles, au
premier essai, sans tri ni retouche.

Lancement (depuis `backend/`, avec un LLM configuré) : `python -m demo.record`, ou
`python -m demo.record <id>…` pour n'enregistrer que ces scénarios et garder les
autres réponses.
"""

from __future__ import annotations

import json
import sys
from datetime import date
from pathlib import Path

from api.llm import LLMConfig, OpenAIChat
from api.main import app  # noqa: F401  (charge backend/.env)
from api.prompts import (
    ChatMessage,
    DraftSettings,
    build_messages,
    build_system_prompt,
    options,
)

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[1] / "frontend" / "src" / "demo" / "recordings.json"
FIRST_DRAFT = "Rédige une première version."


def record(scenario: dict, llm: OpenAIChat) -> dict:
    settings = DraftSettings(**scenario["settings"])
    history: list[ChatMessage] = []
    turns = []
    for request in [FIRST_DRAFT, *scenario["refinements"]]:
        history.append(ChatMessage(role="user", content=request))
        reply = llm.complete(build_messages(settings, history))
        history.append(ChatMessage(role="assistant", content=reply))
        turns.append(
            {
                "request": request,
                "reply": reply,
                "chars": len(reply),
                "max_chars": settings.max_chars,
                "within_limit": len(reply) <= settings.max_chars,
            }
        )
    return {
        "id": scenario["id"],
        "title": scenario["title"],
        "title_en": scenario["title_en"],
        "recorded_on": date.today().isoformat(),
        "settings": settings.model_dump(),
        "system_prompt": build_system_prompt(settings),
        "turns": turns,
    }


def main() -> None:
    scenarios = json.loads((HERE / "scenarios.json").read_text("utf-8"))
    wanted = sys.argv[1:]
    kept = {}
    if wanted:
        previous = json.loads(OUTPUT.read_text("utf-8"))["scenarios"]
        kept = {s["id"]: s for s in previous if s["id"] not in wanted}
    llm = OpenAIChat(LLMConfig.from_env())
    recording = {
        "model": llm.model,
        "options": options(),
        "scenarios": [
            kept[s["id"]] | {"title": s["title"], "title_en": s["title_en"]}
            if s["id"] in kept
            else record(s, llm)
            for s in scenarios
        ],
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        json.dumps(recording, ensure_ascii=False, indent=2) + "\n", "utf-8"
    )
    print(f"{len(scenarios) - len(kept)} scénarios enregistrés avec {llm.model}")


if __name__ == "__main__":
    main()
