from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

import config
from services import llm
from services.rate_limit import RateLimiter

router = APIRouter(tags=["chat"])


class HistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., max_length=4000)


class ChatRequest(BaseModel):
    language: Literal["python", "java", "cpp"]
    code: str = Field("", max_length=config.MAX_CODE_LENGTH)
    error: str = Field("", max_length=8000)
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[HistoryItem] = Field(default_factory=list, max_length=10)
    fix: bool = False  # True — попросить модель вернуть исправленный код


class ChatResponse(BaseModel):
    line: int | None
    explanation: str
    fixed_code: str | None = None
    provider: str


@router.post("/chat", response_model=ChatResponse, dependencies=[Depends(RateLimiter(config.RATE_LIMIT_CHAT))])
async def chat(req: ChatRequest):
    try:
        return await llm.analyze(
            req.language,
            req.code,
            req.error,
            req.message,
            [h.model_dump() for h in req.history],
            req.fix,
        )
    except llm.LLMError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
