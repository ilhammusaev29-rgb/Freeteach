"""Настройки приложения из переменных окружения (.env)."""
import os
import secrets
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _bool(name: str, default: str) -> bool:
    return os.getenv(name, default).strip().lower() in ("1", "true", "yes", "on")


def _list(name: str, default: str) -> list[str]:
    return [x.strip() for x in os.getenv(name, default).split(",") if x.strip()]


# --- CORS ---
ALLOWED_ORIGINS = _list("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")

# --- Judge0 ---
# Публичный бесплатный инстанс Judge0 CE (с лимитами). Для продакшена — self-hosted или RapidAPI.
JUDGE0_URL = os.getenv("JUDGE0_URL", "https://ce.judge0.com").rstrip("/")
JUDGE0_KEY = os.getenv("JUDGE0_KEY", "")  # RapidAPI-ключ или X-Auth-Token своего инстанса
JUDGE0_HOST = os.getenv("JUDGE0_HOST", "")  # для RapidAPI: judge0-ce.p.rapidapi.com

# ID языков в Judge0 CE (можно переопределить, см. GET {JUDGE0_URL}/languages)
JUDGE0_LANGUAGE_IDS = {
    "python": int(os.getenv("JUDGE0_PYTHON_ID", "71")),  # Python 3.8.1
    "java": int(os.getenv("JUDGE0_JAVA_ID", "62")),  # Java (OpenJDK 13.0.1)
    "cpp": int(os.getenv("JUDGE0_CPP_ID", "54")),  # C++ (GCC 9.2.0)
}

# --- LLM ---
# auto: Gemini, если задан ключ, иначе Ollama
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "auto").lower()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-lite-latest")
# Запасные модели, если основная перегружена (503/429) или не ответила за GEMINI_TIMEOUT секунд
GEMINI_FALLBACK_MODELS = _list(
    "GEMINI_FALLBACK_MODELS", "gemini-3.5-flash-lite,gemini-flash-latest"
)
GEMINI_TIMEOUT = float(os.getenv("GEMINI_TIMEOUT", "8"))  # на одну попытку
GEMINI_TOTAL_TIMEOUT = float(os.getenv("GEMINI_TOTAL_TIMEOUT", "25"))  # на весь запрос со всеми повторами
GEMINI_ROUNDS = int(os.getenv("GEMINI_ROUNDS", "3"))  # сколько раз пройти по списку моделей
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5-coder:7b")

# --- Лимиты ---
MAX_CODE_LENGTH = int(os.getenv("MAX_CODE_LENGTH", "20000"))
RATE_LIMIT_RUN = int(os.getenv("RATE_LIMIT_RUN", "20"))  # запросов в минуту с одного IP
RATE_LIMIT_CHAT = int(os.getenv("RATE_LIMIT_CHAT", "10"))
RATE_LIMIT_AUTH = int(os.getenv("RATE_LIMIT_AUTH", "5"))
RATE_LIMIT_NOTES = int(os.getenv("RATE_LIMIT_NOTES", "60"))

# --- Доверенный прокси ---
# Включать ТОЛЬКО если бэкенд реально стоит за прокси, который сам проставляет X-Forwarded-For
# (Render и т.п.) — иначе клиент может подделать заголовок и обойти rate-limit.
TRUST_PROXY = _bool("TRUST_PROXY", "false")

# --- Аккаунты и сессии ---
DATA_DIR = BASE_DIR / "data"
DATABASE_URL = os.getenv("DATABASE_URL", "").strip() or f"sqlite:///{DATA_DIR / 'freeteach.db'}"
# Neon / Render / Supabase выдают postgres:// или postgresql:// — SQLAlchemy нужен явный драйвер psycopg 3
for _prefix in ("postgres://", "postgresql://"):
    if DATABASE_URL.startswith(_prefix):
        DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len(_prefix):]
        break
# Если секрет не задан в .env — генерируем случайный на время работы процесса.
# Это нормально для разработки (сессии просто слетят при перезапуске), но в проде
# JWT_SECRET обязательно нужно задать явно, иначе куки всех пользователей инвалидируются при деплое.
JWT_SECRET = os.getenv("JWT_SECRET", "") or secrets.token_hex(32)
if not os.getenv("JWT_SECRET"):
    print("[config] JWT_SECRET не задан в .env — сгенерирован случайный на время работы процесса.")
SESSION_DAYS = int(os.getenv("SESSION_DAYS", "7"))
COOKIE_SECURE = _bool("COOKIE_SECURE", "false")
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "lax")

# --- Подтверждение почты ---
# Адрес фронтенда — нужен, чтобы собрать ссылку в письме (/verify-email?token=...)
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
EMAIL_VERIFICATION_HOURS = int(os.getenv("EMAIL_VERIFICATION_HOURS", "24"))
# Если SMTP не настроен — письма не отправляются, ссылка просто печатается в консоль бэкенда
# (удобно для разработки; та же логика "auto", что и у LLM_PROVIDER выше)
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
if SMTP_HOST == "smtp.gmail.com":
    # Google показывает пароль приложения группами через пробел — убираем пробелы
    SMTP_PASSWORD = SMTP_PASSWORD.replace(" ", "")
# Brevo HTTP API (https://app.brevo.com → SMTP & API → API keys). Работает по HTTPS — в отличие от SMTP,
# не блокируется бесплатным Render. MAIL_FROM_EMAIL — адрес отправителя, подтверждённый в Brevo (Senders).
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip()
MAIL_FROM_EMAIL = os.getenv("MAIL_FROM_EMAIL", "").strip() or os.getenv("SMTP_USER", "").strip()
MAIL_FROM_NAME = os.getenv("MAIL_FROM_NAME", "FreeTeach")
# Gmail всё равно подставляет адрес аккаунта — поэтому по умолчанию отправитель = SMTP_USER
SMTP_FROM = os.getenv("SMTP_FROM", "") or (
    f"FreeTeach <{SMTP_USER}>" if SMTP_USER else "FreeTeach <noreply@freeteach.local>"
)
