"""Простой in-memory rate limiter (скользящее окно 60 с на IP).

Для одного процесса этого достаточно; при масштабировании — заменить на Redis.
"""
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

import config

WINDOW = 60.0


class RateLimiter:
    def __init__(self, limit: int):
        self.limit = limit
        self.hits: dict[str, deque] = defaultdict(deque)

    def __call__(self, request: Request) -> None:
        # X-Forwarded-For доверяем только если бэкенд реально стоит за прокси (config.TRUST_PROXY) —
        # иначе любой клиент подделывает заголовок и обходит лимит под чужим "IP".
        forwarded = request.headers.get("x-forwarded-for", "") if config.TRUST_PROXY else ""
        ip = forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown")
        now = time.monotonic()
        q = self.hits[ip]
        while q and now - q[0] > WINDOW:
            q.popleft()
        if len(q) >= self.limit:
            raise HTTPException(status_code=429, detail="Слишком много запросов. Подождите минуту.")
        q.append(now)
