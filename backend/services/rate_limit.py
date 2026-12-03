"""Простой in-memory rate limiter (скользящее окно 60 с): лимит на IP + общий лимит на эндпойнт.

Для одного процесса этого достаточно; при масштабировании — заменить на Redis.
"""
import time
from collections import deque

from fastapi import HTTPException, Request

import config

WINDOW = 60.0
MAX_TRACKED_IPS = 10_000  # верхняя граница памяти: не храним больше стольких IP одновременно


def client_ip(request: Request) -> str:
    # X-Forwarded-For берём только если бэкенд реально стоит за прокси (config.TRUST_PROXY).
    # В проде запросы идут через Vercel (rewrite /api → Render): Vercel перезаписывает
    # X-Forwarded-For реальным IP клиента, поэтому левое значение — это клиент.
    # Тот, кто ходит на Render напрямую, может подделать заголовок — от этого страхует
    # общий лимит на эндпойнт (global_limit) ниже.
    if config.TRUST_PROXY:
        forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        if forwarded:
            return forwarded[:64]
    return request.client.host if request.client else "unknown"


class RateLimiter:
    def __init__(self, limit: int, global_limit: int | None = None):
        self.limit = limit
        # Общий потолок на эндпойнт со всех IP вместе — защищает квоты Judge0/Gemini
        # и при подделке IP. По умолчанию — 15 «пользователей» на пределе одновременно.
        self.global_limit = global_limit or limit * 15
        self.hits: dict[str, deque] = {}
        self.all_hits: deque = deque()

    @staticmethod
    def _trim(q: deque, now: float) -> None:
        while q and now - q[0] > WINDOW:
            q.popleft()

    def _cleanup(self, now: float) -> None:
        for key in [k for k, q in self.hits.items() if not q or now - q[-1] > WINDOW]:
            del self.hits[key]

    def __call__(self, request: Request) -> None:
        now = time.monotonic()
        self._trim(self.all_hits, now)
        if len(self.all_hits) >= self.global_limit:
            raise HTTPException(status_code=429, detail="Сервис сейчас перегружен. Подождите минуту.")

        ip = client_ip(request)
        if ip not in self.hits and len(self.hits) >= MAX_TRACKED_IPS:
            self._cleanup(now)
            if len(self.hits) >= MAX_TRACKED_IPS:
                raise HTTPException(status_code=429, detail="Сервис сейчас перегружен. Подождите минуту.")
        q = self.hits.setdefault(ip, deque())
        self._trim(q, now)
        if len(q) >= self.limit:
            raise HTTPException(status_code=429, detail="Слишком много запросов. Подождите минуту.")
        q.append(now)
        self.all_hits.append(now)
