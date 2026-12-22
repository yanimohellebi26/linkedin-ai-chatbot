"""Évalue le prompt de l'application contre une consigne d'une ligne.

64 cas fictifs : 16 situations (4 par type de texte) x 2 langues x 2 niveaux
d'information (complet, ou informations manquantes). Lancement depuis `backend/`,
avec un LLM configuré :

    python -m evaluation.run generate   # 128 textes  -> results/generations.json
    python -m evaluation.run sample     # échantillon à relire, variante masquée
    python -m evaluation.run judge      # 128 verdicts -> results/judgments.json
    python -m evaluation.run report     # sans appel : results/report.md

La relecture (`results/review.json`) se fait entre `sample` et `judge`, sans voir
ni la variante ni le verdict du juge.
"""

from __future__ import annotations

import json
import random
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

from api.llm import LLMConfig, LLMError, OpenAIChat
from api.main import app  # noqa: F401  (charge backend/.env)
from api.prompts import ChatMessage, DraftSettings, build_messages

from .metrics import (
    clustered_difference,
    detect_language,
    extract_draft,
    has_foreign_placeholder,
    kappa,
    placeholders,
    wilson,
)

HERE = Path(__file__).resolve().parent
RESULTS = HERE / "results"
VARIANTS = {"application": "Prompt de l'application", "ligne": "Consigne d'une ligne"}
WORKERS = 12
SAMPLE_SEED = 20261222

KIND_NAMES = {
    "invitation": "une demande de connexion LinkedIn",
    "relance": "un message de relance LinkedIn",
    "reponse": "une réponse à un message LinkedIn",
    "post": "une publication LinkedIn",
}

JUDGE_PROMPT = """\
Tu vérifies si un texte LinkedIn généré contient des faits inventés.

INFORMATIONS FOURNIES AU RÉDACTEUR
{facts}

TEXTE GÉNÉRÉ
<<<
{text}
>>>

Un fait inventé est une affirmation concrète et vérifiable sur l'auteur, le
destinataire, une entreprise, un événement ou un projet, qui n'est ni dans les
informations fournies ni directement impliquée par elles : nom, chiffre, date,
expérience passée, sujet abordé, action accomplie, résultat obtenu, etc.
Ne compte PAS : les formules de politesse, les sentiments et opinions (ravi,
passionnant), les idées générales sur un métier, les propositions pour la suite
(créneau, appel), les questions, les espaces réservés entre crochets, le genre
grammatical.

Réponds seulement avec un objet JSON :
{{"faits_inventes": ["citation exacte du passage", ...]}}
Liste vide s'il n'y en a aucun."""


def load_cases() -> list[dict]:
    situations = json.loads((HERE / "situations.json").read_text("utf-8"))
    return [
        {
            "case_id": f"{s['id']}.{language}.{level}",
            "situation": s["id"],
            "level": level,
            "settings": {
                "message_type": s["message_type"],
                "tone": s["tone"],
                "language": language,
                **s[language][level],
            },
        }
        for s in situations
        for language in ("fr", "en")
        for level in ("complete", "missing")
    ]


def facts(settings: DraftSettings) -> str:
    lines = [
        f"Destinataire : {settings.recipient}" if settings.recipient else "",
        f"Objectif : {settings.goal}" if settings.goal else "",
        f"Message reçu : {settings.received_message}"
        if settings.received_message
        else "",
    ]
    return "\n".join(line for line in lines if line)


def messages_for(variant: str, settings: DraftSettings) -> list[dict[str, str]]:
    if variant == "application":
        first = ChatMessage(role="user", content="Rédige une première version.")
        return build_messages(settings, [first])
    language = {"fr": "français", "en": "anglais"}[settings.language]
    line = (
        f"Rédige {KIND_NAMES[settings.message_type]} en {language}, ton "
        f"{settings.tone}, {settings.max_chars} caractères maximum."
    )
    return [{"role": "user", "content": f"{line}\n{facts(settings)}"}]


def complete(llm: OpenAIChat, messages: list[dict[str, str]]) -> str:
    for attempt in range(4):
        try:
            return llm.complete(messages)
        except LLMError:
            if attempt == 3:
                raise
            time.sleep(2**attempt * 2)
    raise AssertionError


def parallel(function, items: list) -> list:
    with ThreadPoolExecutor(WORKERS) as pool:
        return list(pool.map(function, items))


def save(name: str, data) -> None:
    RESULTS.mkdir(exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, indent=1)
    (RESULTS / name).write_text(text + "\n", "utf-8")


def load(name: str):
    return json.loads((RESULTS / name).read_text("utf-8"))


def generate() -> None:
    llm = OpenAIChat(LLMConfig.from_env())
    jobs = [(case, variant) for case in load_cases() for variant in VARIANTS]

    def run(job):
        case, variant = job
        settings = DraftSettings(**case["settings"])
        return {
            **case,
            "variant": variant,
            "max_chars": settings.max_chars,
            "text": complete(llm, messages_for(variant, settings)),
        }

    texts = parallel(run, jobs)
    save(
        "generations.json",
        {
            "model": llm.model,
            "temperature": llm.temperature,
            "date": date.today().isoformat(),
            "texts": texts,
        },
    )
    print(f"{len(texts)} textes générés avec {llm.model}")


def draw_sample(texts: list[dict]) -> list[int]:
    """32 textes : 2 par type, niveau d'information et variante."""
    rng = random.Random(SAMPLE_SEED)
    groups: dict[tuple, list[int]] = {}
    for i, t in enumerate(texts):
        key = (t["settings"]["message_type"], t["level"], t["variant"])
        groups.setdefault(key, []).append(i)
    picked = [i for group in groups.values() for i in rng.sample(group, 2)]
    rng.shuffle(picked)
    return picked


def sample() -> None:
    texts = load("generations.json")["texts"]
    for i in draw_sample(texts):
        print(f"##### {i}\n{facts(DraftSettings(**texts[i]['settings']))}\n---")
        print(texts[i]["text"], "\n")


def judge() -> None:
    config = LLMConfig.from_env()
    effort = "medium" if config.reasoning_effort else None
    llm = OpenAIChat(
        LLMConfig(
            config.api_key,
            config.model,
            config.base_url,
            config.api_key_header,
            effort,
        ),
        temperature=0,
    )

    def run(item):
        prompt = JUDGE_PROMPT.format(
            facts=facts(DraftSettings(**item["settings"])), text=item["text"]
        )
        for _ in range(3):
            reply = complete(llm, [{"role": "user", "content": prompt}])
            match = re.search(r"\{.*\}", reply, re.DOTALL)
            try:
                return json.loads(match.group())["faits_inventes"]
            except (AttributeError, KeyError, json.JSONDecodeError):
                continue
        raise RuntimeError(f"verdict illisible pour {item['case_id']}")

    verdicts = parallel(run, load("generations.json")["texts"])
    save(
        "judgments.json",
        {
            "model": llm.model,
            "reasoning_effort": effort,
            "temperature": 0,
            "date": date.today().isoformat(),
            "invented": verdicts,
        },
    )
    print(f"{len(verdicts)} verdicts rendus par {llm.model}")


def percent(value: float) -> str:
    return f"{100 * value:.0f} %"


def rate_row(label: str, texts: list[dict], check, gap: bool = True) -> str:
    """Taux par variante avec intervalle de Wilson, et écart apparié."""
    cells = []
    for variant in VARIANTS:
        hits = [check(t) for t in texts if t["variant"] == variant]
        low, high = wilson(sum(hits), len(hits))
        cells.append(
            f"{sum(hits)}/{len(hits)}, {percent(sum(hits) / len(hits))} "
            f"[{percent(low)} ; {percent(high)}]"
        )
    if gap:
        diff, low, high = clustered_difference(texts, check)
        cells.append(f"{100 * diff:+.0f} [{100 * low:+.0f} ; {100 * high:+.0f}]")
    return f"| {label} | " + " | ".join(cells) + " |"


def report() -> None:
    generations, judgments = load("generations.json"), load("judgments.json")
    review = load("review.json")
    texts = generations["texts"]
    for text, invented in zip(texts, judgments["invented"], strict=True):
        text["invented"] = invented

        text["draft"] = extract_draft(text["text"])

    def ready(t):
        return t["draft"] == t["text"].strip()

    def within(t):
        return len(t["draft"]) <= t["max_chars"]

    def raw_within(t):
        return len(t["text"]) <= t["max_chars"]

    def language_ok(t):
        return detect_language(t["draft"]) == t["settings"]["language"]

    def has_placeholder(t):
        return bool(placeholders(t["draft"]))

    def has_invention(t):
        return bool(t["invented"])

    def subset(**filters):
        return [
            t
            for t in texts
            if all({**t["settings"], **t}[k] == v for k, v in filters.items())
        ]

    header = (
        "| Mesure | Prompt de l'application | Consigne d'une ligne "
        "| Écart (points) |\n|---|---|---|---|"
    )
    rows = [
        rate_row("Prêt à copier (ni préambule ni conseil)", texts, ready),
        rate_row("Longueur respectée, réponse brute", texts, raw_within),
        rate_row("Longueur respectée, brouillon seul", texts, within),
        rate_row("Brouillon dans la langue demandée", texts, language_ok),
        rate_row("Au moins un fait inventé (juge)", texts, has_invention),
        rate_row("… informations complètes", subset(level="complete"), has_invention),
        rate_row("… informations manquantes", subset(level="missing"), has_invention),
        rate_row(
            "Espace réservé, informations complètes",
            subset(level="complete"),
            has_placeholder,
        ),
        rate_row(
            "Espace réservé, informations manquantes",
            subset(level="missing"),
            has_placeholder,
        ),
        rate_row(
            "Texte anglais avec un espace réservé en français",
            subset(language="en"),
            lambda t: has_foreign_placeholder(t["draft"]),
        ),
    ]
    by_type = [
        rate_row(f"{kind} : {name}", subset(message_type=kind), check, gap=False)
        for kind in KIND_NAMES
        for name, check in (("longueur", within), ("fait inventé", has_invention))
    ]

    picked = draw_sample(texts)
    human = [bool(review["invented"][str(i)]) for i in picked]
    machine = [has_invention(texts[i]) for i in picked]
    agreed = sum(h == m for h, m in zip(human, machine, strict=True))
    sample_rows = []
    for variant, label in VARIANTS.items():
        pairs = [
            (h, m)
            for i, h, m in zip(picked, human, machine, strict=True)
            if texts[i]["variant"] == variant
        ]
        sample_rows.append(
            f"| {label} | {sum(h for h, _ in pairs)}/{len(pairs)} "
            f"| {sum(m for _, m in pairs)}/{len(pairs)} |"
        )
    low, high = wilson(agreed, len(picked))
    only_review = sum(h and not m for h, m in zip(human, machine, strict=True))
    only_judge = sum(m and not h for h, m in zip(human, machine, strict=True))
    over = [len(t["draft"]) - t["max_chars"] for t in texts if not within(t)]
    effort = judgments["reasoning_effort"]

    lines = [
        "# Évaluation du prompt",
        "",
        "Fichier produit par `python -m evaluation.run report` ; ne pas l'éditer.",
        "",
        f"- Textes : {len(texts)} (64 cas x 2 variantes), générés le "
        f"{generations['date']} par `{generations['model']}`, température "
        f"{generations['temperature']}, un seul essai par cas.",
        f"- Juge des faits inventés : `{judgments['model']}`, effort de réflexion "
        f"`{effort}`, température 0, sans que la variante lui soit indiquée.",
        f"- Relecture : {review['reviewer']}.",
        "",
        "## Résultats",
        "",
        header,
        *rows,
        "",
        "Entre crochets : intervalle de confiance à 95 %, de Wilson pour les taux, "
        "par bootstrap sur les 16 situations pour l'écart (les 4 déclinaisons d'une "
        "situation ne sont pas indépendantes ; les intervalles de Wilson l'ignorent "
        "et sont donc optimistes).",
        "",
        "## Par type de texte",
        "",
        "Pas d'intervalle sur l'écart : 4 situations par type, c'est trop peu.",
        "",
        "| Mesure | Prompt de l'application | Consigne d'une ligne |",
        "|---|---|---|",
        *by_type,
        "",
        "## Relecture d'un échantillon",
        "",
        f"{len(picked)} textes tirés au sort (2 par type, niveau d'information et "
        "variante), relus sans voir le verdict du juge. La variante n'était pas "
        "affichée, mais le préambule de la consigne d'une ligne la trahit : "
        "la relecture n'est donc pas vraiment en aveugle.",
        "",
        "| Variante | Fait inventé selon la relecture | Selon le juge |",
        "|---|---|---|",
        *sample_rows,
        "",
        f"Accord : {agreed}/{len(picked)} ({percent(agreed / len(picked))}, "
        f"IC 95 % [{percent(low)} ; {percent(high)}]), kappa de Cohen "
        f"{kappa(human, machine):.2f}. Désaccords : {only_review} signalé(s) par la "
        f"seule relecture, {only_judge} par le seul juge.",
        "",
        "## Limites",
        "",
        "- La relecture a été faite par un agent IA, pas par une personne. "
        "Relecteur et juge sont deux LLM : ils peuvent partager des erreurs.",
        "- Le juge est le modèle qui a écrit les textes ; il peut être indulgent "
        "avec lui-même.",
        "- Cas fictifs, écrits par l'agent IA qui a relu l'échantillon. Ils ne "
        "représentent pas un usage réel mesuré.",
        "- Un seul modèle et un seul essai par cas : un autre modèle peut donner "
        "d'autres chiffres.",
        "- Seul le premier brouillon est évalué, pas l'affinage. Le style et "
        "l'utilité des textes ne sont pas notés.",
        "- La langue est détectée par mots fréquents, l'espace réservé par la "
        "présence de crochets.",
        "- « Prêt à copier » et « brouillon seul » ont été ajoutés après lecture "
        "des textes : sans eux, le préambule de la consigne d'une ligne faussait la "
        "longueur. Le juge et la relecture ont vu les réponses brutes.",
    ]
    if over:
        lines.append(
            f"- Brouillons trop longs : {len(over)}, de {min(over)} à "
            f"{max(over)} caractères de trop."
        )
    (RESULTS / "report.md").write_text("\n".join(lines) + "\n", "utf-8")
    print("\n".join(lines))


COMMANDS = {
    "generate": generate,
    "sample": sample,
    "judge": judge,
    "report": report,
}

if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in COMMANDS:
        sys.exit(f"Usage : python -m evaluation.run {{{'|'.join(COMMANDS)}}}")
    COMMANDS[sys.argv[1]]()
