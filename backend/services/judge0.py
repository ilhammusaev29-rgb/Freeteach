"""Клиент Judge0: отправляет код на выполнение в sandbox и возвращает результат."""
import base64
import logging

import httpx

import config

log = logging.getLogger(__name__)


class Judge0Error(Exception):
    pass


def _b64(s: str) -> str:
    return base64.b64encode(s.encode("utf-8")).decode("ascii")


def _unb64(s: str | None) -> str:
    if not s:
        return ""
    return base64.b64decode(s).decode("utf-8", errors="replace")


def _headers() -> dict[str, str]:
    headers = {"Content-Type": "application/json"}
    if config.JUDGE0_KEY:
        if config.JUDGE0_HOST:  # RapidAPI
            headers["X-RapidAPI-Key"] = config.JUDGE0_KEY
            headers["X-RapidAPI-Host"] = config.JUDGE0_HOST
        else:  # self-hosted с AUTHN_TOKEN
            headers["X-Auth-Token"] = config.JUDGE0_KEY
    return headers


# Перевод статусов Judge0 на русский
STATUS_RU = {
    3: "Успешно",
    4: "Неверный ответ",
    5: "Превышено время выполнения",
    6: "Ошибка компиляции",
    7: "Ошибка выполнения (SIGSEGV)",
    8: "Ошибка выполнения (SIGXFSZ)",
    9: "Ошибка выполнения (SIGFPE)",
    10: "Ошибка выполнения (SIGABRT)",
    11: "Ошибка выполнения (NZEC)",
    12: "Ошибка выполнения",
    13: "Внутренняя ошибка Judge0",
    14: "Ошибка формата выполнения",
}


async def run(language: str, code: str, stdin: str = "") -> dict:
    language_id = config.JUDGE0_LANGUAGE_IDS[language]
    payload = {
        "language_id": language_id,
        "source_code": _b64(code),
        "stdin": _b64(stdin),
    }
    url = f"{config.JUDGE0_URL}/submissions?base64_encoded=true&wait=true"
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(url, json=payload, headers=_headers())
    except httpx.HTTPError as e:
        raise Judge0Error(f"Компилятор недоступен: {e.__class__.__name__}") from e

    if resp.status_code == 429:
        raise Judge0Error("Лимит запросов к компилятору исчерпан. Попробуйте позже.")
    if resp.status_code >= 400:
        log.warning("Judge0 ответил %s: %s", resp.status_code, resp.text[:500])
        raise Judge0Error(f"Ошибка выполнения кода (Judge0 вернул {resp.status_code})")

    data = resp.json()
    status = data.get("status") or {}
    status_id = status.get("id")
    stderr = _unb64(data.get("stderr"))
    # Для ошибок выполнения без stderr показываем системное сообщение
    if not stderr and status_id and status_id >= 5 and status_id != 6:
        stderr = _unb64(data.get("message"))

    return {
        "stdout": _unb64(data.get("stdout")),
        "stderr": stderr,
        "compile_output": _unb64(data.get("compile_output")),
        "status": STATUS_RU.get(status_id, status.get("description", "Неизвестно")),
        "status_id": status_id,
        "time": float(data["time"]) if data.get("time") else None,
        "memory": data.get("memory"),
    }
