"""Mesures de l'évaluation, sans appel réseau."""

from __future__ import annotations

import random
import re
from collections.abc import Callable
from math import sqrt

WORDS = {
    "fr": {"je", "vous", "de", "la", "le", "les", "et", "une", "pour", "est", "votre"},
    "en": {"i", "you", "of", "the", "and", "a", "for", "is", "your", "to", "with"},
}
FRENCH_LABEL = re.compile(
    r"\b(mon|ma|mes|votre|vos|nom|prénom|poste|entreprise|lien|ville|sujet|du|des|"
    r"de|la|le|les|une?)\b",
    re.IGNORECASE,
)


PREAMBLE = re.compile(r"^(voici|here is|here's)\b", re.IGNORECASE)
SEPARATOR = re.compile(r"^\s*(\*{3,}|-{3,})\s*$")
TRAILING_NOTE = re.compile(
    r"^\W*(note|(quelques )?conseils?|traduction|pourquoi|statistiques)\b[^:\n]*:",
    re.IGNORECASE,
)


def extract_draft(text: str) -> str:
    """Brouillon seul, sans préambule, séparateurs, citation ni conseils."""
    lines = text.strip().splitlines()
    if not PREAMBLE.match(lines[0]):
        return text.strip()
    lines = lines[1:]
    marks = [i for i, line in enumerate(lines) if SEPARATOR.match(line)]
    if marks:
        # Un séparateur suivi de conseils ferme le brouillon ; les autres en font
        # partie.
        closing = [
            i
            for i in marks[1:]
            if TRAILING_NOTE.match(next(filter(str.strip, lines[i + 1 :]), ""))
        ]
        lines = lines[marks[0] + 1 : closing[0] if closing else len(lines)]
    for i, line in enumerate(lines):
        if i > 0 and TRAILING_NOTE.match(line):
            lines = lines[:i]
            break
    draft = "\n".join(re.sub(r"^> ?", "", line) for line in lines).strip()
    return draft.strip('"«» \n')


def placeholders(text: str) -> list[str]:
    return re.findall(r"\[([^\]\n]+)\]", text)


def has_foreign_placeholder(text: str) -> bool:
    """Vrai si un espace réservé est libellé en français."""
    return any(FRENCH_LABEL.search(label) for label in placeholders(text))


def detect_language(text: str) -> str:
    """Langue dominante, par comptage de mots fréquents hors crochets."""
    words = re.findall(r"[a-zà-ÿ]+", re.sub(r"\[[^\]]*\]", " ", text.lower()))
    scores = {lang: sum(w in common for w in words) for lang, common in WORDS.items()}
    return max(scores, key=scores.get)


def wilson(hits: int, total: int, z: float = 1.96) -> tuple[float, float]:
    """Intervalle de confiance de Wilson d'une proportion."""
    rate = hits / total
    center = rate + z * z / (2 * total)
    margin = z * sqrt(rate * (1 - rate) / total + z * z / (4 * total * total))
    scale = 1 + z * z / total
    return max(0.0, (center - margin) / scale), min(1.0, (center + margin) / scale)


def clustered_difference(
    texts: list[dict], check: Callable[[dict], bool], draws: int = 5000
) -> tuple[float, float, float]:
    """Écart application - consigne d'une ligne, bootstrap par situation."""
    clusters: dict[str, list[int]] = {}
    for text in texts:
        sign = 1 if text["variant"] == "application" else -1
        clusters.setdefault(text["situation"], []).append(sign * bool(check(text)))
    # Chaque situation pèse autant : même nombre de cas par variante.
    means = [sum(values) / (len(values) / 2) for values in clusters.values()]
    rng = random.Random(0)
    boot = sorted(
        sum(rng.choices(means, k=len(means))) / len(means) for _ in range(draws)
    )
    low, high = boot[int(0.025 * draws)], boot[int(0.975 * draws) - 1]
    return sum(means) / len(means), low, high


def kappa(first: list[bool], second: list[bool]) -> float:
    """Kappa de Cohen entre deux séries de verdicts binaires."""
    total = len(first)
    observed = sum(a == b for a, b in zip(first, second, strict=True)) / total
    p, q = sum(first) / total, sum(second) / total
    expected = p * q + (1 - p) * (1 - q)
    return 1.0 if expected == 1 else (observed - expected) / (1 - expected)
