import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

import config
from auth import DUMMY_HASH, clear_session_cookie, get_current_user, hash_password, set_session_cookie, verify_password
from db import get_db
from models import User
from services.mailer import send_verification_email, smtp_configured
from services.rate_limit import RateLimiter

router = APIRouter(prefix="/auth", tags=["auth"])


def _issue_verification(user: User) -> str:
    token = secrets.token_urlsafe(32)
    user.verification_token = token
    user.verification_expires = datetime.now(timezone.utc) + timedelta(hours=config.EMAIL_VERIFICATION_HOURS)
    return token


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=200)
    display_name: str = Field("", max_length=100)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=200)


class UserOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    email: str
    display_name: str
    email_verified: bool


class VerifyEmailRequest(BaseModel):
    token: str = Field(..., max_length=100)


@router.post("/register", response_model=UserOut, dependencies=[Depends(RateLimiter(config.RATE_LIMIT_AUTH))])
def register(req: RegisterRequest, response: Response, background: BackgroundTasks, db: Session = Depends(get_db)):
    email = req.email.lower()
    if db.query(User).filter(User.email == email).first():
        # Нарочно общая формулировка — не подтверждаем и не опровергаем существование email
        raise HTTPException(status_code=400, detail="Не удалось зарегистрироваться с этими данными")
    user = User(email=email, password_hash=hash_password(req.password), display_name=req.display_name.strip())
    token = _issue_verification(user)
    db.add(user)
    db.commit()
    db.refresh(user)
    set_session_cookie(response, user.id)
    background.add_task(send_verification_email, user.email, token)
    return user


@router.post("/login", response_model=UserOut, dependencies=[Depends(RateLimiter(config.RATE_LIMIT_AUTH))])
def login(req: LoginRequest, response: Response, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email.lower()).first()
    password_ok = verify_password(req.password, user.password_hash if user else DUMMY_HASH)
    if not user or not password_ok:
        raise HTTPException(status_code=401, detail="Неверный email или пароль")
    set_session_cookie(response, user.id)
    return user


@router.post("/logout")
def logout(response: Response):
    clear_session_cookie(response)
    return {"ok": True}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.post("/verify-email", response_model=UserOut)
def verify_email(req: VerifyEmailRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.verification_token == req.token).first()
    # SQLite не хранит tzinfo у DateTime — читается naive, поэтому сравниваем явно в UTC
    expires = user.verification_expires if user else None
    if expires and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    expired = not user or not expires or expires < datetime.now(timezone.utc)
    if expired:
        raise HTTPException(status_code=400, detail="Ссылка недействительна или устарела")
    user.email_verified = True
    user.verification_token = None
    user.verification_expires = None
    db.commit()
    db.refresh(user)
    return user


@router.post(
    "/resend-verification",
    response_model=UserOut,
    dependencies=[Depends(RateLimiter(config.RATE_LIMIT_AUTH))],
)
def resend_verification(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.email_verified:
        return user
    if not smtp_configured():
        raise HTTPException(status_code=503, detail="Отправка писем на сервере пока не настроена")
    token = _issue_verification(user)
    db.commit()
    db.refresh(user)
    # Здесь, в отличие от регистрации, ждём результат: пользователь нажал кнопку и должен
    # узнать правду, а не «письмо отправлено», когда SMTP его отклонил
    if not send_verification_email(user.email, token):
        raise HTTPException(status_code=502, detail="Не удалось отправить письмо. Попробуйте позже.")
    return user
