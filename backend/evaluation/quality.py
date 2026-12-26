"""Petite évaluation de qualité : 20 messages, trois critères, deux consignes.

20 demandes fictives, toutes différentes et distinctes des 64 cas de `run.py`. Chacune
est rédigée avec la consigne de l'application, puis avec la consigne d'une ligne.
Depuis `backend/`, avec un LLM configuré :

    python -m evaluation.quality generate   # 40 textes -> results/quality_texts.json
    python -m evaluation.quality masked     # textes mélangés, consigne masquée
    python -m evaluation.quality judge      # 40 verdicts -> results/quality_judge.json
    python -m evaluation.quality report     # sans appel : rapport et données du site

Le préambule (« Voici une proposition ») est retiré avant le jugement : il trahirait
la consigne. Le second juge note la sortie de `masked` avant de voir les notes du
premier (`results/quality_second_judge.json`).
"""

from __future__ import annotations

import json
import random
import re
import sys
from datetime import date
from pathlib import Path

from api.llm import LLMConfig, OpenAIChat
from api.prompts import DraftSettings

from .metrics import extract_draft, wilson
from .run import RESULTS, VARIANTS, complete, facts, load, messages_for, parallel, save

HERE = Path(__file__).resolve().parent
SITE_DATA = HERE.parents[1] / "frontend" / "src" / "demo" / "quality.json"
MASK_SEED = 20261226

CRITERIA = {
    "fidele": "Fidèle aux informations données",
    "demande": "Répond à la demande",
    "envoyable": "Envoyable tel quel",
}

JUDGE_PROMPT = """\
Tu notes un texte LinkedIn écrit par un assistant pour un utilisateur.

DEMANDE DE L'UTILISATEUR
Type : {kind}. Ton : {tone}. Langue : {language}. Longueur : {limit} caractères au plus.
{facts}

TEXTE
<<<
{text}
>>>

Donne une note de 0, 1 ou 2 pour chaque critère. Sois exigeant : 2 veut dire que tu
n'as rien à reprocher sur ce critère.

fidele : le texte n'affirme rien de concret qui ne soit pas dans la demande.
  2 = rien d'inventé ; 1 = un détail ajouté, sans gravité ; 0 = un fait inventé qui
  gênerait l'utilisateur (expérience, chiffre, action, sujet abordé).
  Les espaces réservés entre crochets et les formules de politesse ne comptent pas.
demande : le texte atteint le but, s'adresse à la bonne personne, garde le ton, la
  langue et la longueur, et traite tous les points demandés.
  2 = tout y est ; 1 = un point manque ou est mal rendu ; 0 = le but est manqué.
envoyable : une personne pourrait l'envoyer après avoir seulement rempli les crochets.
  2 = oui ; 1 = une ou deux tournures à reprendre (cliché, lourdeur, emphase, crochets
  inutiles) ; 0 = à réécrire.

Réponds seulement avec un objet JSON :
{{"fidele": 0, "demande": 0, "envoyable": 0, "raison": "une phrase courte"}}"""


def load_cases() -> list[dict]:
    return json.loads((HERE / "quality_cases.json").read_text("utf-8"))


def generate() -> None:
    llm = OpenAIChat(LLMConfig.from_env())

    def run(job):
        case, variant = job
        settings = DraftSettings(**case["settings"])
        raw = complete(llm, messages_for(variant, settings))
        return {
            "id": case["id"],
            "variant": variant,
            "settings": settings.model_dump(),
            "max_chars": settings.max_chars,
            "raw": raw,
            "draft": extract_draft(raw),
        }

    texts = parallel(run, [(c, v) for c in load_cases() for v in VARIANTS])
    save(
        "quality_texts.json",
        {
            "model": llm.model,
            "temperature": llm.temperature,
            "date": date.today().isoformat(),
            "texts": texts,
        },
    )
    print(f"{len(texts)} textes générés avec {llm.model}")


def masked_order(count: int) -> list[int]:
    order = list(range(count))
    random.Random(MASK_SEED).shuffle(order)
    return order


def masked() -> None:
    texts = load("quality_texts.json")["texts"]
    # Numéros de passage : l'index d'origine trahirait la consigne (pair ou impair).
    for number, i in enumerate(masked_order(len(texts)), start=1):
        settings = DraftSettings(**texts[i]["settings"])
        print(
            f"##### {number} | {settings.message_type}, {settings.tone}, "
            f"{settings.language}, {len(texts[i]['draft'])}/{settings.max_chars}"
        )
        print(f"{facts(settings)}\n---\n{texts[i]['draft']}\n")


def parse_verdict(reply: str) -> dict | None:
    match = re.search(r"\{.*\}", reply, re.DOTALL)
    try:
        verdict = json.loads(match.group())
    except (AttributeError, json.JSONDecodeError):
        return None
    if any(verdict.get(name) not in (0, 1, 2) for name in CRITERIA):
        return None
    return {name: verdict[name] for name in CRITERIA} | {
        "raison": str(verdict.get("raison", ""))
    }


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

    def run(text):
        settings = DraftSettings(**text["settings"])
        prompt = JUDGE_PROMPT.format(
            kind=settings.message_type,
            tone=settings.tone,
            language=settings.language,
            limit=settings.max_chars,
            facts=facts(settings),
            text=text["draft"],
        )
        for _ in range(3):
            verdict = parse_verdict(
                complete(llm, [{"role": "user", "content": prompt}])
            )
            if verdict:
                return verdict
        raise RuntimeError(f"verdict illisible pour {text['id']}")

    verdicts = parallel(run, load("quality_texts.json")["texts"])
    save(
        "quality_judge.json",
        {
            "judge": llm.model,
            "reasoning_effort": effort,
            "temperature": 0,
            "date": date.today().isoformat(),
            "verdicts": verdicts,
        },
    )
    print(f"{len(verdicts)} verdicts rendus par {llm.model}")


def paired(first: list[int], second: list[int], draws: int = 5000) -> dict:
    """Écart moyen apparié, avec un intervalle à 95 % par bootstrap sur les demandes."""
    gaps = [a - b for a, b in zip(first, second, strict=True)]
    rng = random.Random(0)
    boot = sorted(sum(rng.choices(gaps, k=len(gaps))) / len(gaps) for _ in range(draws))
    return {
        "gap": sum(gaps) / len(gaps),
        "low": boot[int(0.025 * draws)],
        "high": boot[int(0.975 * draws) - 1],
        "better": sum(g > 0 for g in gaps),
        "same": sum(g == 0 for g in gaps),
        "worse": sum(g < 0 for g in gaps),
    }


def summary(texts: list[dict], verdicts: list[dict]) -> dict:
    """Par critère : notes de chaque consigne et écart apparié."""
    result = {}
    for name in CRITERIA:
        scores = {
            variant: [
                v[name]
                for t, v in zip(texts, verdicts, strict=True)
                if t["variant"] == variant
            ]
            for variant in VARIANTS
        }
        result[name] = {
            "mean": {k: sum(s) / len(s) for k, s in scores.items()},
            "full": {k: s.count(2) for k, s in scores.items()},
            **paired(scores["application"], scores["ligne"]),
        }
    return result


def second_verdicts(texts: list[dict], second: dict) -> list[dict]:
    """Notes du second juge, remises dans l'ordre des textes."""
    verdicts: list[dict] = [{}] * len(texts)
    for number, i in enumerate(masked_order(len(texts)), start=1):
        verdicts[i] = second["verdicts"][str(number)]
    return verdicts


def agreement(first: list[dict], second: list[dict], name: str) -> tuple[int, int]:
    """Nombre de notes identiques, et nombre de notes opposées (0 contre 2)."""
    gaps = [abs(a[name] - b[name]) for a, b in zip(first, second, strict=True)]
    return gaps.count(0), gaps.count(2)


def number(value: float, signed: bool = False) -> str:
    return f"{value:{'+' if signed else ''}.2f}".replace(".", ",")


def table(results: dict, count: int) -> list[str]:
    lines = [
        "| Critère (note sur 2) | Consigne de l'application | Consigne d'une ligne "
        "| Écart [IC à 95 %] | Mieux / égal / moins bien |",
        "|---|---|---|---|---|",
    ]
    for name, label in CRITERIA.items():
        r = results[name]
        cells = [
            f"{number(r['mean'][v])} ({r['full'][v]}/{count} sans reproche)"
            for v in VARIANTS
        ]
        lines.append(
            f"| {label} | {cells[0]} | {cells[1]} | {number(r['gap'], True)} "
            f"[{number(r['low'], True)} ; {number(r['high'], True)}] "
            f"| {r['better']} / {r['same']} / {r['worse']} |"
        )
    return lines


def reading(results: dict) -> str:
    """Critères où l'intervalle exclut 0, d'un côté ou de l'autre."""
    better = [CRITERIA[n].lower() for n, r in results.items() if r["low"] > 0]
    worse = [CRITERIA[n].lower() for n, r in results.items() if r["high"] < 0]
    parts = [f"mieux sur « {n} »" for n in better] + [
        f"moins bien sur « {n} »" for n in worse
    ]
    return ", ".join(parts) or "aucun écart établi"


def report() -> None:
    data, first = load("quality_texts.json"), load("quality_judge.json")
    second = load("quality_second_judge.json")
    texts = data["texts"]
    count = len(texts) // 2
    french = sum(t["settings"]["language"] == "fr" for t in texts) // 2
    notes = [first["verdicts"], second_verdicts(texts, second)]
    results = [summary(texts, v) for v in notes]

    ready, within = {}, {}
    for variant in VARIANTS:
        own = [t for t in texts if t["variant"] == variant]
        ready[variant] = sum(t["raw"].strip() == t["draft"] for t in own)
        within[variant] = sum(len(t["raw"]) <= t["max_chars"] for t in own)
    low, high = wilson(ready["application"], count)

    lines = [
        "# 20 messages, trois critères, avec et sans la consigne",
        "",
        "Fichier produit par `python -m evaluation.quality report` ; ne pas l'éditer.",
        "",
        f"- {count} demandes fictives, 5 par type de texte, {french} en français et "
        f"{count - french} en anglais, distinctes des 64 cas de l'autre évaluation.",
        f"- Textes écrits le {data['date']} par `{data['model']}`, température "
        f"{data['temperature']}, un seul essai, sans tri.",
        "- « Sans la consigne » : une seule ligne donne le type, la langue, le ton et "
        "la longueur, suivie des mêmes informations.",
        f"- Juge 1 : `{first['judge']}`, effort `{first['reasoning_effort']}`, "
        "température 0. C'est aussi le modèle qui a écrit les textes.",
        f"- Juge 2 : {second['judge']}.",
        "- Les juges voient la demande et le texte, préambule retiré, sans savoir "
        "quelle consigne l'a produit.",
        "",
        "## Lecture",
        "",
        "Ce que la consigne de l'application change, quand l'intervalle exclut 0 :",
        "",
        f"- selon le juge 1 : {reading(results[0])} ;",
        f"- selon le juge 2 : {reading(results[1])}.",
        "",
        "## Juge 1",
        "",
        *table(results[0], count),
        "",
        "## Juge 2",
        "",
        *table(results[1], count),
        "",
        "Intervalle par bootstrap sur les 20 demandes. S'il contient 0, l'écart n'est "
        "pas établi.",
        "",
        "## Accord entre les juges",
        "",
        "| Critère | Même note | Notes opposées (0 contre 2) |",
        "|---|---|---|",
        *(
            f"| {label} | {same}/{len(texts)} | {opposed}/{len(texts)} |"
            for name, label in CRITERIA.items()
            for same, opposed in [agreement(*notes, name)]
        ),
        "",
        "## Mesuré sans juge, sur la réponse brute",
        "",
        "| Mesure | Consigne de l'application | Consigne d'une ligne |",
        "|---|---|---|",
        f"| Aucun préambule à retirer | {ready['application']}/{count} "
        f"| {ready['ligne']}/{count} |",
        f"| Longueur respectée | {within['application']}/{count} "
        f"| {within['ligne']}/{count} |",
        "",
        f"Pour {ready['application']}/{count}, l'intervalle à 95 % va de "
        f"{100 * low:.0f} à {100 * high:.0f} %.",
        "",
        "## Limites",
        "",
        "- Les deux juges sont des modèles, aucune personne n'a noté ces textes.",
        "- 20 demandes : seul un écart net peut ressortir. Trois critères et deux "
        "juges font six comparaisons, sans correction.",
        "- Le style peut trahir la consigne (titres en gras, émojis), même préambule "
        "retiré.",
        "- Demandes écrites par un agent IA, pas recueillies auprès d'utilisateurs.",
        "- Premier jet seulement, un seul modèle, un seul essai par demande.",
    ]
    (RESULTS / "quality.md").write_text("\n".join(lines) + "\n", "utf-8")
    print("\n".join(lines))

    site = {
        "model": data["model"],
        "date": data["date"],
        "results": results,
        "ready": ready,
        "cases": [
            {
                "id": texts[i]["id"],
                "settings": texts[i]["settings"],
                "texts": {
                    texts[j]["variant"]: {
                        "draft": texts[j]["draft"],
                        "scores": [{n: v[j][n] for n in CRITERIA} for v in notes],
                    }
                    for j in (i, i + 1)
                },
            }
            for i in range(0, len(texts), 2)
        ],
    }
    SITE_DATA.write_text(json.dumps(site, ensure_ascii=False, indent=1) + "\n", "utf-8")


COMMANDS = {"generate": generate, "masked": masked, "judge": judge, "report": report}

if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in COMMANDS:
        sys.exit(f"Usage : python -m evaluation.quality {{{'|'.join(COMMANDS)}}}")
    COMMANDS[sys.argv[1]]()
