"""API FastAPI du chatbot LinkedIn.

Lancement (depuis `backend/`) : `uvicorn api.main:app --reload`
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .limits import CallLimiter, LimitReached
from .llm import ChatModel, LLMConfig, LLMError, LLMNotConfigured, OpenAIChat
from .prompts import (
    ChatMessage,
    DraftSettings,
    build_messages,
    build_system_prompt,
    options,
)

# backend/.env, s'il existe (les variables déjà définies sont prioritaires).
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

app = FastAPI(
    title="LinkedIn AI Chatbot",
    description="Assistant de rédaction de messages et publications LinkedIn.",
    version="0.3.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        o.strip()
        for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
        if o.strip()
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class PromptRequest(BaseModel):
    settings: DraftSettings = Field(default_factory=DraftSettings)


class ChatRequest(BaseModel):
    settings: DraftSettings = Field(default_factory=DraftSettings)
    messages: list[ChatMessage] = Field(min_length=1, max_length=100)


class ChatResponse(BaseModel):
    reply: str
    model: str
    chars: int
    max_chars: int
    within_limit: bool


def get_llm() -> ChatModel:
    """Dépendance remplaçable dans les tests (`app.dependency_overrides`)."""
    try:
        return OpenAIChat(LLMConfig.from_env())
    except LLMNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


limiter = CallLimiter.from_env()


def get_limiter() -> CallLimiter:
    return limiter


def visitor(request: Request) -> str:
    """Adresse du visiteur. `X-Real-IP` n'est lu que chez Vercel, qui l'écrit."""
    if os.getenv("VERCEL") and (ip := request.headers.get("x-real-ip")):
        return ip
    return request.client.host if request.client else "inconnu"


@app.get("/")
async def root():
    return {"message": "Bienvenue sur le chatbot LinkedIn IA !"}


@app.get("/api/health")
async def health():
    config = LLMConfig.from_env()
    return {
        "status": "ok",
        "llm_configured": config.configured,
        "model": config.model,
    }


@app.get("/api/options")
async def get_options():
    return options()


@app.post("/api/prompt")
async def preview_prompt(request: PromptRequest):
    """Renvoie le prompt système généré, sans appeler le LLM."""
    return {"system_prompt": build_system_prompt(request.settings)}


@app.post("/api/chat", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    llm: Annotated[ChatModel, Depends(get_llm)],
    calls: Annotated[CallLimiter, Depends(get_limiter)],
    who: Annotated[str, Depends(visitor)],
):
    if request.messages[-1].role != "user":
        raise HTTPException(
            status_code=422, detail="Le dernier message doit venir de l'utilisateur."
        )
    if request.settings.missing_received_message:
        raise HTTPException(
            status_code=422,
            detail="Collez le message reçu : il est nécessaire pour y répondre.",
        )
    try:
        calls.hit(who)
    except LimitReached as exc:
        raise HTTPException(
            status_code=429,
            detail=str(exc),
            headers={"Retry-After": str(exc.retry_after)},
        ) from exc
    try:
        reply = llm.complete(build_messages(request.settings, request.messages))
    except LLMError as exc:
        raise HTTPException(
            status_code=502, detail=f"Erreur du service LLM : {exc}"
        ) from exc
    limit = request.settings.max_chars
    return ChatResponse(
        reply=reply,
        model=llm.model,
        chars=len(reply),
        max_chars=limit,
        within_limit=len(reply) <= limit,
    )
