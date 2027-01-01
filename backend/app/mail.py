"""Mail transports. Acceptance by a provider does not confirm inbox delivery."""

import smtplib
import ssl
from email.message import EmailMessage

import httpx

CONTACT_TO = "jahanzaibc03@gmail.com"


def smtp(cfg, message):
    with smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=6) as client:
        client.starttls(context=ssl.create_default_context())
        if cfg.smtp_user:
            client.login(cfg.smtp_user, cfg.smtp_password.get_secret_value())
        if client.send_message(message):
            raise smtplib.SMTPException("Recipient refused")


def notify_contact(cfg, row):
    try:
        if cfg.smtp_host and cfg.smtp_from:
            msg = EmailMessage()
            msg["To"], msg["From"] = CONTACT_TO, cfg.smtp_from
            msg["Reply-To"] = row["email"]
            msg["Subject"] = "Agro Detector contact request"
            msg.set_content(
                "\n".join(
                    f"{k}: {row[k]}"
                    for k in (
                        "name",
                        "email",
                        "phone",
                        "subject",
                        "created_at",
                        "message",
                    )
                )
            )
            smtp(cfg, msg)
            return "accepted"
        if (
            cfg.emailjs_service_id
            and cfg.emailjs_template_id
            and cfg.emailjs_public_key.get_secret_value()
        ):
            payload = {
                "service_id": cfg.emailjs_service_id,
                "template_id": cfg.emailjs_template_id,
                "user_id": cfg.emailjs_public_key.get_secret_value(),
                "template_params": {
                    "from_name": row["name"],
                    "from_email": row["email"],
                    "reply_to": row["email"],
                    "phone": row["phone"],
                    "subject": row["subject"],
                    "message": row["message"],
                    "submitted_at": row["created_at"].isoformat(),
                    "to_email": CONTACT_TO,
                },
            }
            if cfg.emailjs_private_key.get_secret_value():
                payload["accessToken"] = cfg.emailjs_private_key.get_secret_value()
            response = httpx.post(
                "https://api.emailjs.com/api/v1.0/email/send", json=payload, timeout=6
            )
            return (
                "accepted"
                if response.status_code == 200 and response.text.strip() == "OK"
                else "failed"
            )
        return "unconfigured"
    except (httpx.HTTPError, OSError, smtplib.SMTPException, ValueError):
        return "failed"
