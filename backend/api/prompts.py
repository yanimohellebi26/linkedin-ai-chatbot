"""Construction des prompts envoyés au LLM.

Module pur (aucun appel réseau) : il transforme les réglages choisis dans
l'interface (type de message, ton, langue, contexte) en un prompt système,
puis assemble l'historique de conversation à envoyer au modèle.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

# Types de messages pris en charge. `max_chars` est la longueur cible imposée
# au modèle et affichée dans l'interface ; ce sont des choix de l'application,
# alignés sur les usages courants de LinkedIn (note d'invitation courte,
# publication longue).
MESSAGE_TYPES: dict[str, dict] = {
    "invitation": {
        "label": "Demande de connexion",
        "max_chars": 300,
        "instructions": (
            "Rédige une note d'invitation à se connecter. Une seule phrase "
            "d'accroche qui explique pourquoi tu contactes cette personne, "
            "en citant un élément précis de son profil. Pas de discours "
            "commercial."
        ),
    },
    "relance": {
        "label": "Message de relance",
        "max_chars": 800,
        "instructions": (
            "Rédige un message de relance après une première prise de "
            "contact restée sans réponse ou un échange passé. Rappelle "
            "brièvement le contexte et propose une prochaine étape simple."
        ),
    },
    "reponse": {
        "label": "Réponse à un message",
        "max_chars": 800,
        "instructions": (
            "Rédige une réponse à un message reçu. Réponds d'abord à ce qui "
            "est demandé, puis ouvre la suite de l'échange si c'est utile."
        ),
    },
    "post": {
        "label": "Publication",
        "max_chars": 3000,
        "instructions": (
            "Rédige une publication LinkedIn. Première ligne accrocheuse, "
            "paragraphes courts, une idée par paragraphe, une question ou un "
            "appel à l'action à la fin. Au plus trois hashtags pertinents."
        ),
    },
}

TONES: dict[str, dict] = {
    "professionnel": {
        "label": "Professionnel",
        "instructions": "Ton professionnel, courtois et direct.",
    },
    "chaleureux": {
        "label": "Chaleureux",
        "instructions": "Ton chaleureux et personnel, sans familiarité excessive.",
    },
    "enthousiaste": {
        "label": "Enthousiaste",
        "instructions": "Ton énergique et positif, sans superlatifs creux.",
    },
    "concis": {
        "label": "Concis",
        "instructions": "Va droit au but : phrases courtes, aucun remplissage.",
    },
}

LANGUAGES: dict[str, str] = {
    "fr": "français",
    "en": "anglais",
}

# Nombre maximal de messages d'historique transmis au modèle (fenêtre de
# contexte glissante : les plus anciens sont abandonnés).
MAX_HISTORY = 20

MessageType = Literal["invitation", "relance", "reponse", "post"]
Tone = Literal["professionnel", "chaleureux", "enthousiaste", "concis"]
Language = Literal["fr", "en"]


class DraftSettings(BaseModel):
    """Réglages de rédaction choisis par l'utilisateur."""

    message_type: MessageType = "invitation"
    tone: Tone = "professionnel"
    language: Language = "fr"
    recipient: str = Field(
        default="",
        max_length=2000,
        description="Ce que l'on sait du destinataire (poste, parcours, intérêts).",
    )
    goal: str = Field(
        default="",
        max_length=1000,
        description="Objectif du message (proposer un échange, remercier...).",
    )


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


def max_chars_for(message_type: str) -> int:
    return MESSAGE_TYPES[message_type]["max_chars"]


def build_system_prompt(settings: DraftSettings) -> str:
    """Assemble le prompt système à partir des réglages."""
    kind = MESSAGE_TYPES[settings.message_type]
    tone = TONES[settings.tone]
    language = LANGUAGES[settings.language]

    lines = [
        "Tu es un assistant de rédaction pour LinkedIn. Tu aides l'utilisateur "
        "à écrire des messages et des publications naturels, personnalisés et "
        "adaptés à un contexte professionnel.",
        "",
        f"Type de texte : {kind['label']}. {kind['instructions']}",
        f"Ton : {tone['instructions']}",
        f"Langue de rédaction : {language}.",
        f"Longueur : {kind['max_chars']} caractères au maximum, espaces compris.",
    ]
    if settings.recipient.strip():
        lines.append(f"Destinataire : {settings.recipient.strip()}")
    if settings.goal.strip():
        lines.append(f"Objectif : {settings.goal.strip()}")
    lines += [
        "",
        "Règles :",
        "- Réponds uniquement avec le texte prêt à copier, sans préambule ni "
        "commentaire.",
        "- N'invente aucun fait sur l'utilisateur ou le destinataire : si une "
        "information manque, laisse un espace réservé entre crochets, par "
        "exemple [nom de l'entreprise].",
        "- Si l'utilisateur demande une modification, réécris le texte complet "
        "en tenant compte de sa demande.",
    ]
    return "\n".join(lines)


def build_messages(
    settings: DraftSettings, history: list[ChatMessage]
) -> list[dict[str, str]]:
    """Prompt système suivi des `MAX_HISTORY` derniers messages."""
    recent = history[-MAX_HISTORY:]
    return [{"role": "system", "content": build_system_prompt(settings)}] + [
        {"role": m.role, "content": m.content} for m in recent
    ]


def options() -> dict:
    """Choix proposés par l'interface (listes déroulantes)."""
    return {
        "message_types": [
            {"value": k, "label": v["label"], "max_chars": v["max_chars"]}
            for k, v in MESSAGE_TYPES.items()
        ],
        "tones": [{"value": k, "label": v["label"]} for k, v in TONES.items()],
        "languages": [
            {"value": k, "label": v.capitalize()} for k, v in LANGUAGES.items()
        ],
    }
