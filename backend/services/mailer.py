"""Отправка писем: реальный SMTP, если задан в .env, иначе — ссылка просто в лог сервера.

Тот же принцип "auto", что и у LLM_PROVIDER в config.py: фича полностью рабочая
и тестируемая без почтового провайдера, а когда он появится — просто добавить
SMTP_* в backend/.env, код менять не нужно.
"""
import logging
import smtplib
from email.message import EmailMessage

import config

log = logging.getLogger(__name__)


def smtp_configured() -> bool:
    return bool(config.SMTP_HOST and config.SMTP_USER and config.SMTP_PASSWORD)


def send_verification_email(to_email: str, token: str) -> bool:
    """Отправляет письмо; True — SMTP-сервер принял письмо."""
    link = f"{config.FRONTEND_URL}/verify-email?token={token}"

    if not smtp_configured():
        log.warning("SMTP не настроен — ссылка для подтверждения %s: %s", to_email, link)
        print(f"[mailer] Письмо для {to_email} не отправлено (нет SMTP). Ссылка подтверждения: {link}")
        return False

    msg = EmailMessage()
    msg["Subject"] = "Подтвердите email на FreeTeach"
    msg["From"] = config.SMTP_FROM
    msg["To"] = to_email
    msg.set_content(
        "Привет!\n\n"
        "Подтвердите свой email на FreeTeach, перейдя по ссылке "
        f"(действует {config.EMAIL_VERIFICATION_HOURS} ч.):\n{link}\n\n"
        "Если вы не регистрировались на FreeTeach — просто проигнорируйте это письмо."
    )

    try:
        with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=10) as smtp:
            smtp.starttls()
            smtp.login(config.SMTP_USER, config.SMTP_PASSWORD)
            smtp.send_message(msg)
    except (smtplib.SMTPException, OSError) as e:
        # Письмо — не критичный путь регистрации: пользователь должен остаться зарегистрированным,
        # даже если почтовый сервер сейчас недоступен. Подробности — только в серверный лог.
        log.warning("Не удалось отправить письмо подтверждения на %s: %s", to_email, e)
        return False
    return True
