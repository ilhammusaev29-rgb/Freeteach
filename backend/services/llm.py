"""Клиент LLM: Gemini API (основной) и Ollama (запасной).

Модель получает код с номерами строк и должна вернуть JSON {"line", "explanation"}.
"""
import asyncio
import json
import logging
import re
import time

import httpx

import config

log = logging.getLogger(__name__)

SYSTEM_PROMPT = (config.BASE_DIR / "prompts" / "error_helper.txt").read_text(encoding="utf-8")

LANGUAGE_NAMES = {"python": "Python", "java": "Java", "cpp": "C++"}


class LLMError(Exception):
    pass


def active_provider() -> str:
    if config.LLM_PROVIDER in ("gemini", "ollama"):
        return config.LLM_PROVIDER
    return "gemini" if config.GEMINI_API_KEY else "ollama"


def number_lines(code: str) -> str:
    return "\n".join(f"{i}| {line}" for i, line in enumerate(code.splitlines(), start=1))


def build_user_prompt(language: str, code: str, error: str, message: str, fix: bool = False) -> str:
    return (
        f"Язык: {LANGUAGE_NAMES.get(language, language)}\n"
        f"Режим: {'исправить' if fix else 'объяснить'}\n\n"
        f"Код ученика:\n```\n{number_lines(code)}\n```\n\n"
        f"Вывод ошибки:\n```\n{error.strip() or '(ошибок при запуске нет или код ещё не запускали)'}\n```\n\n"
        f"Вопрос ученика: {message}"
    )


_LINE_PREFIX = re.compile(r"^\s*\d+\|\s?")


def clean_fixed_code(value, original: str) -> str | None:
    """Чистит fixed_code: убирает markdown и случайные префиксы "N| "; None, если изменений нет."""
    if not isinstance(value, str) or not value.strip():
        return None
    code = re.sub(r"^```[\w+]*\n|\n?```\s*$", "", value.strip("\n"))
    lines = code.splitlines()
    if lines and all(_LINE_PREFIX.match(l) for l in lines if l.strip()):
        lines = [_LINE_PREFIX.sub("", l, count=1) for l in lines]
    code = "\n".join(lines)
    if original.endswith("\n") and not code.endswith("\n"):
        code += "\n"
    if code.strip() == original.strip():
        return None
    return code


def parse_response(text: str, code: str) -> dict:
    """Достаёт JSON из ответа модели; устойчив к ```json``` обёрткам и лишнему тексту."""
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
    data = None
    try:
        data = json.loads(cleaned)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", cleaned, re.S)
        if m:
            try:
                data = json.loads(m.group(0))
            except json.JSONDecodeError:
                pass
    if not isinstance(data, dict):
        return {"line": None, "explanation": cleaned or "Не удалось получить ответ от модели.", "fixed_code": None}

    line = data.get("line")
    try:
        line = int(line) if line is not None else None
    except (TypeError, ValueError):
        line = None
    total = max(len(code.splitlines()), 1)
    if line is not None and not 1 <= line <= total:
        line = None

    explanation = str(data.get("explanation") or "").strip() or "Модель не дала объяснения."
    return {"line": line, "explanation": explanation, "fixed_code": clean_fixed_code(data.get("fixed_code"), code)}


class RetryableLLMError(LLMError):
    """Перегрузка / таймаут — имеет смысл попробовать запасную модель."""


async def _gemini(history: list[dict], user_prompt: str) -> str:
    """Перебирает модели по кругу (с короткими паузами), пока не уложимся в общий бюджет времени.

    Google периодически отвечает 503 «high demand» — обычно через секунду-две проходит,
    поэтому одна неудача не должна валить чат.
    """
    if not config.GEMINI_API_KEY:
        raise LLMError("Не задан GEMINI_API_KEY")
    models = [config.GEMINI_MODEL] + [m for m in config.GEMINI_FALLBACK_MODELS if m != config.GEMINI_MODEL]
    deadline = time.monotonic() + config.GEMINI_TOTAL_TIMEOUT
    last_error: LLMError | None = None
    for attempt in range(config.GEMINI_ROUNDS):
        for model in models:
            left = deadline - time.monotonic()
            if left < 1:
                break
            try:
                return await _gemini_call(model, history, user_prompt, min(config.GEMINI_TIMEOUT, left))
            except RetryableLLMError as e:
                last_error = e
        if deadline - time.monotonic() < 2:
            break
        await asyncio.sleep(0.8 * (attempt + 1))
    raise last_error or LLMError("Gemini недоступен")


async def _gemini_call(model: str, history: list[dict], user_prompt: str, timeout: float) -> str:
    contents = [
        {"role": "model" if h["role"] == "assistant" else "user", "parts": [{"text": h["content"]}]}
        for h in history
    ]
    contents.append({"role": "user", "parts": [{"text": user_prompt}]})
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
    }
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(url, json=body, headers={"x-goog-api-key": config.GEMINI_API_KEY})
    except httpx.TimeoutException as e:
        raise RetryableLLMError(f"Gemini ({model}) не ответил вовремя") from e
    except httpx.TransportError as e:
        raise RetryableLLMError(f"Нет связи с Gemini ({e.__class__.__name__})") from e
    if resp.status_code == 404:  # модель сняли с поддержки — пробуем следующую
        raise RetryableLLMError(f"Модель {model} больше недоступна")
    if resp.status_code in (429, 500, 502, 503, 504):
        raise RetryableLLMError(
            "Gemini сейчас перегружен или лимит запросов исчерпан. Попробуйте через минуту."
        )
    if resp.status_code >= 400:
        log.warning("Gemini (%s) ответил %s: %s", model, resp.status_code, resp.text[:500])
        raise LLMError(f"Gemini вернул ошибку {resp.status_code}")
    data = resp.json()
    try:
        return "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"])
    except (KeyError, IndexError) as e:
        raise RetryableLLMError("Gemini вернул пустой ответ (возможно, сработал фильтр безопасности)") from e


async def _ollama(history: list[dict], user_prompt: str) -> str:
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages += [{"role": h["role"], "content": h["content"]} for h in history]
    messages.append({"role": "user", "content": user_prompt})
    body = {
        "model": config.OLLAMA_MODEL,
        "messages": messages,
        "stream": False,
        "format": "json",
        "options": {"temperature": 0.2},
    }
    try:
        async with httpx.AsyncClient(timeout=120) as client:
            resp = await client.post(f"{config.OLLAMA_URL}/api/chat", json=body)
    except httpx.HTTPError as e:
        raise LLMError(
            "Ollama недоступна. Задайте GEMINI_API_KEY в backend/.env или запустите Ollama."
        ) from e
    if resp.status_code >= 400:
        log.warning("Ollama ответила %s: %s", resp.status_code, resp.text[:500])
        raise LLMError(f"Ollama вернула ошибку {resp.status_code}")
    return resp.json().get("message", {}).get("content", "")


async def analyze(
    language: str, code: str, error: str, message: str, history: list[dict], fix: bool = False
) -> dict:
    user_prompt = build_user_prompt(language, code, error, message, fix)
    provider = active_provider()
    try:
        raw = await (_gemini if provider == "gemini" else _ollama)(history, user_prompt)
    except httpx.HTTPError as e:
        raise LLMError(f"Ошибка соединения с LLM ({provider}): {e.__class__.__name__}") from e
    result = parse_response(raw, code)
    result["provider"] = provider
    return result
