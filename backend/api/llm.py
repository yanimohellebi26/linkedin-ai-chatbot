"""Client LLM : API Chat Completions d'OpenAI ou de tout service compatible.

La configuration passe par des variables d'environnement (voir `.env.example`) :
- `OPENAI_API_KEY`  : clé d'API (obligatoire pour générer du texte) ;
- `OPENAI_MODEL`    : modèle à utiliser (par défaut `gpt-4o-mini`) ;
- `OPENAI_BASE_URL` : URL d'un service compatible OpenAI (facultatif) ;
- `OPENAI_API_KEY_HEADER` : en-tête où envoyer la clé quand le service ne lit pas
  `Authorization: Bearer` (facultatif, `x-goog-api-key` pour Vertex AI) ;
- `OPENAI_REASONING_EFFORT` : effort de réflexion des modèles qui en ont un
  (facultatif, `minimal` pour Gemini Flash).
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Protocol

DEFAULT_MODEL = "gpt-4o-mini"


class LLMNotConfigured(RuntimeError):
    """Aucune clé d'API n'est définie."""


class LLMError(RuntimeError):
    """Le service LLM est injoignable ou n'a pas renvoyé de texte exploitable."""


class ChatModel(Protocol):
    model: str

    def complete(self, messages: list[dict[str, str]]) -> str: ...


@dataclass(frozen=True)
class LLMConfig:
    api_key: str | None
    model: str
    base_url: str | None
    api_key_header: str | None = None
    reasoning_effort: str | None = None

    @classmethod
    def from_env(cls) -> LLMConfig:
        return cls(
            api_key=os.getenv("OPENAI_API_KEY") or None,
            model=os.getenv("OPENAI_MODEL") or DEFAULT_MODEL,
            base_url=os.getenv("OPENAI_BASE_URL") or None,
            api_key_header=os.getenv("OPENAI_API_KEY_HEADER") or None,
            reasoning_effort=os.getenv("OPENAI_REASONING_EFFORT") or None,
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
        self._extra = (
            {"reasoning_effort": config.reasoning_effort}
            if config.reasoning_effort
            else {}
        )
        # Le SDK envoie toujours `Authorization: Bearer <api_key>`. Quand la clé
        # voyage dans un autre en-tête, on y met une valeur factice.
        header = config.api_key_header
        self._client = OpenAI(
            api_key="unused" if header else config.api_key,
            base_url=config.base_url,
            default_headers={header: config.api_key} if header else None,
            timeout=60,
        )

    def complete(self, messages: list[dict[str, str]]) -> str:
        from openai import OpenAIError

        try:
            response = self._client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=self.temperature,
                **self._extra,
            )
        except OpenAIError as exc:
            raise LLMError(str(exc)) from exc
        if not response.choices:
            raise LLMError("le modèle n'a renvoyé aucune réponse. Réessayez.")
        choice = response.choices[0]
        if choice.finish_reason == "length":
            raise LLMError(
                "la réponse a été coupée avant la fin (limite de tokens du modèle "
                "atteinte). Réessayez ou demandez un texte plus court."
            )
        if choice.finish_reason == "content_filter":
            raise LLMError("la réponse a été bloquée par le filtre du fournisseur.")
        content = (choice.message.content or "").strip()
        if not content:
            raise LLMError("le modèle a renvoyé une réponse vide. Réessayez.")
        return content
