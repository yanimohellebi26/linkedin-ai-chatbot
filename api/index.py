"""Point d'entrée Vercel : l'API FastAPI de `backend/` en une fonction Python.

Le projet Vercel ne contient que les variables VERTEX_* et GEMINI_MODEL ; elles
sont traduites ici dans les réglages du client compatible OpenAI.
"""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
sys.modules.pop("api", None)  # ce dossier s'appelle aussi « api »

if os.getenv("VERTEX_API_KEY"):
    project = os.environ["VERTEX_PROJECT"].strip()
    location = (os.getenv("VERTEX_LOCATION") or "global").strip()
    model = (os.getenv("GEMINI_MODEL") or "gemini-3.5-flash").strip()
    os.environ |= {
        "OPENAI_API_KEY": os.environ["VERTEX_API_KEY"].strip(),
        "OPENAI_API_KEY_HEADER": "x-goog-api-key",
        "OPENAI_BASE_URL": "https://aiplatform.googleapis.com/v1/projects/"
        f"{project}/locations/{location}/endpoints/openapi",
        "OPENAI_MODEL": f"google/{model.removeprefix('google/')}",
        "OPENAI_REASONING_EFFORT": "minimal",
    }
for name, value in {
    "CHAT_LIMIT_PER_HOUR": "20",
    "CHAT_LIMIT_PER_DAY": "300",
    "OPENAI_MAX_TOKENS": "1500",
    "OPENAI_TIMEOUT": "20",
}.items():
    os.environ.setdefault(name, value)

from api.main import app  # noqa: E402

__all__ = ["app"]
