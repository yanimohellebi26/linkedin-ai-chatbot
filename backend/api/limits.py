"""Garde-fous d'une instance publique : appels par visiteur et par jour.

Les compteurs vivent en mémoire : sur un hébergement sans serveur, chaque
instance a les siens. C'est un frein à l'abus, pas une facturation exacte ; le
plafond de dépense se règle chez le fournisseur.
"""

from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from collections.abc import Callable
from threading import Lock

HOUR, DAY = 3600, 86400


class LimitReached(RuntimeError):
    """La limite est atteinte ; `retry_after` est en secondes."""

    def __init__(self, message: str, retry_after: int):
        super().__init__(message)
        self.retry_after = retry_after


class CallLimiter:
    """Fenêtres glissantes. Une limite à 0 est désactivée."""

    def __init__(
        self,
        per_hour: int = 0,
        per_day: int = 0,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.per_hour, self.per_day, self._clock = per_hour, per_day, clock
        self._by_visitor: dict[str, deque[float]] = defaultdict(deque)
        self._all: deque[float] = deque()
        self._lock = Lock()

    @classmethod
    def from_env(cls) -> CallLimiter:
        return cls(
            per_hour=int(os.getenv("CHAT_LIMIT_PER_HOUR") or 0),
            per_day=int(os.getenv("CHAT_LIMIT_PER_DAY") or 0),
        )

    def hit(self, visitor: str) -> None:
        now = self._clock()
        with self._lock:
            for key in [k for k, q in self._by_visitor.items() if q[-1] <= now - HOUR]:
                del self._by_visitor[key]
            while self._all and self._all[0] <= now - DAY:
                self._all.popleft()
            if self.per_day and len(self._all) >= self.per_day:
                raise LimitReached(
                    "Le nombre d'appels prévu pour la journée est atteint.",
                    int(self._all[0] + DAY - now) + 1,
                )
            recent = self._by_visitor.get(visitor, deque())
            while recent and recent[0] <= now - HOUR:
                recent.popleft()
            if self.per_hour and len(recent) >= self.per_hour:
                wait = int(recent[0] + HOUR - now) + 1
                raise LimitReached(
                    f"Vous avez fait {self.per_hour} demandes en une heure. "
                    f"Réessayez dans {wait // 60 + 1} min.",
                    wait,
                )
            recent.append(now)
            self._by_visitor[visitor] = recent
            self._all.append(now)
