"""Хэширование паролей и сессионные JWT в httpOnly-куке."""
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

import config
from db import get_db
from models import User

COOKIE_NAME = "freeteach_session"
JWT_ALG = "HS256"


def _pw_bytes(password: str) -> bytes:
    # bcrypt учитывает только первые 72 байта, а bcrypt>=5 на более длинном пароле падает
    # с ValueError (→ 500 при регистрации; 37 кириллических символов = 74 байта).
    # Обрезаем явно и одинаково при хэшировании и проверке.
    return password.encode("utf-8")[:72]


def hash_password(password: str) -> str:
    return bcrypt.hashpw(_pw_bytes(password), bcrypt.gensalt()).decode("ascii")


# Хэш-пустышка: при входе с несуществующим email всё равно делаем bcrypt-проверку,
# чтобы время ответа не выдавало, зарегистрирован ли адрес.
DUMMY_HASH = bcrypt.hashpw(b"freeteach-dummy-password", bcrypt.gensalt()).decode("ascii")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(_pw_bytes(password), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_session_token(user_id: int) -> str:
    payload = {
        "sub": str(user_id),
        "exp": datetime.now(timezone.utc) + timedelta(days=config.SESSION_DAYS),
    }
    return jwt.encode(payload, config.JWT_SECRET, algorithm=JWT_ALG)


def decode_session_token(token: str) -> int | None:
    try:
        payload = jwt.decode(token, config.JWT_SECRET, algorithms=[JWT_ALG])
        return int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError, TypeError):
        return None


def set_session_cookie(response, user_id: int) -> None:
    response.set_cookie(
        COOKIE_NAME,
        create_session_token(user_id),
        max_age=config.SESSION_DAYS * 24 * 3600,
        httponly=True,
        secure=config.COOKIE_SECURE,
        samesite=config.COOKIE_SAMESITE,
        path="/",
    )


def clear_session_cookie(response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get(COOKIE_NAME)
    user_id = decode_session_token(token) if token else None
    user = db.get(User, user_id) if user_id else None
    if not user:
        raise HTTPException(status_code=401, detail="Требуется вход в аккаунт")
    return user
