"""Отправка писем: Brevo HTTP API или SMTP, если заданы в окружении, иначе — ссылка просто в лог сервера.

- Brevo (BREVO_API_KEY) — по HTTPS. Нужен там, где исходящий SMTP закрыт
  (бесплатный Render блокирует порты 25/465/587 → «Network is unreachable»).
- SMTP (SMTP_HOST/USER/PASSWORD) — для хостингов, где SMTP открыт, и для локальной разработки.
- Ничего не задано — фича всё равно тестируема: ссылка подтверждения печатается в лог.
"""
import logging
import smtplib
from email.message import EmailMessage

import httpx

import config

log = logging.getLogger(__name__)

BREVO_URL = "https://api.brevo.com/v3/smtp/email"
SUBJECT = "Подтвердите email на FreeTeach"


def brevo_configured() -> bool:
    return bool(config.BREVO_API_KEY and config.MAIL_FROM_EMAIL)


def smtp_configured() -> bool:
    return bool(config.SMTP_HOST and config.SMTP_USER and config.SMTP_PASSWORD)


def mail_configured() -> bool:
    return brevo_configured() or smtp_configured()


def _body(link: str) -> str:
    return (
        "Привет!\n\n"
        "Подтвердите свой email на FreeTeach, перейдя по ссылке "
        f"(действует {config.EMAIL_VERIFICATION_HOURS} ч.):\n{link}\n\n"
        "Если вы не регистрировались на FreeTeach — просто проигнорируйте это письмо."
    )


def _send_brevo(to_email: str, text: str) -> None:
    resp = httpx.post(
        BREVO_URL,
        headers={"api-key": config.BREVO_API_KEY, "accept": "application/json"},
        json={
            "sender": {"name": config.MAIL_FROM_NAME, "email": config.MAIL_FROM_EMAIL},
            "to": [{"email": to_email}],
            "subject": SUBJECT,
            "textContent": text,
        },
        timeout=10,
    )
    if resp.status_code >= 400:
        # В ответе Brevo — код и описание ошибки (ключ туда не попадает)
        raise RuntimeError(f"Brevo ответил {resp.status_code}: {resp.text[:300]}")


def _send_smtp(to_email: str, text: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = SUBJECT
    msg["From"] = config.SMTP_FROM
    msg["To"] = to_email
    msg.set_content(text)
    with smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=10) as smtp:
        smtp.starttls()
        smtp.login(config.SMTP_USER, config.SMTP_PASSWORD)
        smtp.send_message(msg)


def send_verification_email(to_email: str, token: str) -> bool:
    """Отправляет письмо; True — почтовый сервис принял письмо."""
    link = f"{config.FRONTEND_URL}/verify-email?token={token}"

    if not mail_configured():
        log.warning("Почта не настроена — ссылка для подтверждения %s: %s", to_email, link)
        print(f"[mailer] Письмо для {to_email} не отправлено (почта не настроена). Ссылка подтверждения: {link}")
        return False

    try:
        if brevo_configured():
            _send_brevo(to_email, _body(link))
        else:
            _send_smtp(to_email, _body(link))
    except (smtplib.SMTPException, OSError, httpx.HTTPError, RuntimeError) as e:
        # Письмо — не критичный путь регистрации: пользователь должен остаться зарегистрированным,
        # даже если почтовый сервис сейчас недоступен. Подробности — только в серверный лог.
        log.warning("Не удалось отправить письмо подтверждения на %s: %s", to_email, e)
        return False
    return True
