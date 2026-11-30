from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

import config
from services import judge0
from services.rate_limit import RateLimiter

router = APIRouter(tags=["compiler"])


class RunRequest(BaseModel):
    language: Literal["python", "java", "cpp"]
    code: str = Field(..., max_length=config.MAX_CODE_LENGTH)
    stdin: str = Field("", max_length=10000)


class RunResponse(BaseModel):
    stdout: str
    stderr: str
    compile_output: str
    status: str
    status_id: int | None
    time: float | None
    memory: int | None


@router.post("/run", response_model=RunResponse, dependencies=[Depends(RateLimiter(config.RATE_LIMIT_RUN))])
async def run_code(req: RunRequest):
    if not req.code.strip():
        raise HTTPException(status_code=400, detail="Код пустой")
    try:
        return await judge0.run(req.language, req.code, req.stdin)
    except judge0.Judge0Error as e:
        raise HTTPException(status_code=502, detail=str(e)) from e
