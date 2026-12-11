"""Client LLM : API Chat Completions d'OpenAI ou de tout service compatible.

La configuration passe par des variables d'environnement (voir `.env.example`) :
- `OPENAI_API_KEY`  : clé d'API (obligatoire pour générer du texte) ;
- `OPENAI_MODEL`    : modèle à utiliser (par défaut `gpt-4o-mini`) ;
- `OPENAI_BASE_URL` : URL d'un service compatible OpenAI (facultatif).
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Protocol

DEFAULT_MODEL = "gpt-4o-mini"


class LLMNotConfigured(RuntimeError):
    """Aucune clé d'API n'est définie."""


class LLMError(RuntimeError):
    """Le service LLM a renvoyé une erreur ou est injoignable."""


class ChatModel(Protocol):
    model: str

    def complete(self, messages: list[dict[str, str]]) -> str: ...


@dataclass(frozen=True)
class LLMConfig:
    api_key: str | None
    model: str
    base_url: str | None

    @classmethod
    def from_env(cls) -> "LLMConfig":
        return cls(
            api_key=os.getenv("OPENAI_API_KEY") or None,
            model=os.getenv("OPENAI_MODEL") or DEFAULT_MODEL,
            base_url=os.getenv("OPENAI_BASE_URL") or None,
        )

    @property
    def configured(self) -> bool:
        return self.api_key is not None


class OpenAIChat:
    """Appel synchrone à `chat.completions.create`."""

    def __init__(self, config: LLMConfig, temperature: float = 0.7):
        if not config.configured:
            raise LLMNotConfigured(
                "OPENAI_API_KEY n'est pas défini : copiez backend/.env.example "
                "vers backend/.env et renseignez votre clé."
            )
        # Import différé : le reste de l'API (options, aperçu du prompt)
        # fonctionne sans que le SDK soit sollicité.
        from openai import OpenAI

        self.model = config.model
        self.temperature = temperature
        self._client = OpenAI(
            api_key=config.api_key, base_url=config.base_url, timeout=60
        )

    def complete(self, messages: list[dict[str, str]]) -> str:
        from openai import OpenAIError

        try:
            response = self._client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=self.temperature,
            )
        except OpenAIError as exc:
            raise LLMError(str(exc)) from exc
        content = response.choices[0].message.content
        return (content or "").strip()
