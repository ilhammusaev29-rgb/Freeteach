"""FreeTeach backend: прокси к Judge0 (запуск кода) и LLM (анализ ошибок).

Запуск:  uvicorn main:app --reload
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

import config
from db import init_db
from routers import auth, chat, compiler, notes

app = FastAPI(title="FreeTeach API", version="0.1.0")

init_db()

# allow_credentials=True нужен для сессионной куки — именно поэтому allow_origins
# всегда явный список из config.ALLOWED_ORIGINS и никогда "*" (с credentials браузеры
# это и не разрешат). Эндпойнты, которые меняют данные, принимают только JSON-тело —
# обычная HTML-форма так не умеет, а межсайтовый fetch/XHR с чужого источника не пройдёт
# CORS-preflight. Это и есть практическая CSRF-защита для этого API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


app.include_router(compiler.router)
app.include_router(chat.router)
app.include_router(auth.router)
app.include_router(notes.router)


@app.get("/health")
def health():
    from services.llm import active_provider

    return {"status": "ok", "judge0": config.JUDGE0_URL, "llm": active_provider()}
