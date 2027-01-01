"""Only provider acceptance is observable. Never log a message, link, or server reply."""

import logging
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr
from html import escape

import httpx

log = logging.getLogger("uvicorn.error")


class SubmissionUnknown(Exception):
    """The connection failed while submitting a message. Avoid blind retries."""


def smtp(cfg, message):
    client = smtplib.SMTP(cfg.smtp_host, cfg.smtp_port, timeout=8)
    try:
        client.starttls(context=ssl.create_default_context())
        client.login(cfg.smtp_user, cfg.smtp_password.get_secret_value())
        try:
            if client.send_message(message):
                raise smtplib.SMTPRecipientsRefused({})
        except (smtplib.SMTPResponseException, smtplib.SMTPRecipientsRefused):
            raise
        except OSError as exc:
            raise SubmissionUnknown from exc
    finally:
        client.close()


def email(cfg, to, subject, body, action=None):
    msg = EmailMessage()
    msg["From"] = formataddr((cfg.email_from_name, cfg.smtp_from))
    msg["To"] = to
    msg["Subject"] = subject
    text = body
    button = ""
    if action:
        title, url = action
        text += "\n\n" + url
        button = f'<p style="margin:30px 0"><a style="background:#255a3d;color:white;padding:14px 20px;border-radius:8px;text-decoration:none" href="{escape(url)}">{escape(title)}</a></p><small>Or open this link<br>{escape(url)}</small>'
    msg.set_content(text)
    msg.add_alternative(
        f"""<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head>
    <body style="margin:0;background:#f4f7ee;color:#203929;font:16px/1.6 Arial,sans-serif;padding:16px">
    <div style="max-width:540px;margin:auto;background:white;border-radius:14px;padding:24px;overflow-wrap:anywhere">
    <strong style="color:#255a3d;letter-spacing:2px">AGRO DETECTOR</strong>
    <h2>{escape(subject)}</h2><div style="white-space:pre-wrap">{escape(body)}</div>{button}
    <hr style="border:0;border-top:1px solid #dce6de;margin-top:30px"><small>Agro Detector · University of Central Punjab</small>
    </div></body></html>""",
        subtype="html",
    )
    return msg


def submit(cfg, message):
    if not cfg.mail_ready:
        return "unconfigured"
    try:
        smtp(cfg, message)
        return "accepted"
    except SubmissionUnknown:
        log.warning("SMTP submission outcome unknown")
        return "unknown"
    except (OSError, ValueError) as exc:
        log.warning("SMTP submission failed (%s)", type(exc).__name__)
        return "failed"


def account_link(cfg, recipient, kind, token):
    url = f"{cfg.frontend_url}/{kind}#token={token}"
    if kind == "verify-account":
        subject = "Welcome to Agro Detector"
        body = f"Confirm your email address to finish setting up your account. This link expires in {cfg.email_verification_token_expire_hours} hours.\n\nIf you did not request this, ignore this email. Never share this link."
        title = "Verify my email"
    else:
        subject = "Reset your Agro Detector password"
        body = f"Use this single-use link to choose a new password within {cfg.password_reset_token_expire_minutes} minutes.\n\nIf you did not request this, ignore this email. Your password will stay the same. Never share this link."
        title = "Reset my password"
    return submit(cfg, email(cfg, recipient, subject, body, (title, url)))


def confirmation(cfg, row):
    return submit(
        cfg,
        email(
            cfg,
            row["email"],
            "Agro Detector received your message",
            f"Thank you for contacting Agro Detector. Your message is available to our team.\n\nReference {row['_id']}",
        ),
    )


def notify_contact(cfg, row):
    if cfg.smtp_host:
        if not cfg.mail_ready:
            return "unconfigured"
        body = "\n".join(
            f"{k.title()}: {row[k]}" for k in ("name", "email", "phone", "subject")
        )
        body += f"\nSubmitted: {row['created_at'].isoformat()}\nReference: {row['_id']}\n\n{row['message']}"
        msg = email(
            cfg, cfg.contact_receiver_email, "Agro Detector contact request", body
        )
        msg["Reply-To"] = row["email"]
        return submit(cfg, msg)
    try:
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
                    "message": str(row["_id"]) + "\n" + row["message"],
                    "submitted_at": row["created_at"].isoformat(),
                    "to_email": cfg.contact_receiver_email,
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
    except httpx.HTTPError:
        return "unknown"
    except (OSError, ValueError):
        return "failed"
