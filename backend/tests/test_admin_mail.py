from datetime import timedelta
from secrets import token_hex

import pytest
from dotenv import dotenv_values
from fastapi import HTTPException
from pydantic import SecretStr
from pymongo.errors import AutoReconnect

from app.database import now
from app.mail import SubmissionUnknown
from app.security import digest
from scripts import manage
from scripts.manage import check_admin, provision

from .test_api import farmer, login, register, staff


@pytest.mark.parametrize("outcome", ["accepted", "failed", "unknown"])
def test_private_gmail_setup(cfg, tmp_path, monkeypatch, capsys, outcome):
    path = tmp_path / ".env"
    original = "KEEP_ME=unchanged\nSMTP_PASSWORD=\n"
    path.write_text(original)
    cfg.smtp_host = "smtp.gmail.com"
    cfg.smtp_user = cfg.smtp_from = cfg.contact_receiver_email = "sender@example.com"
    code = token_hex(8)
    visits, attempts = [], []
    monkeypatch.setattr(manage, "ROOT", tmp_path)
    monkeypatch.setattr(manage.sys.stdin, "isatty", lambda: True)
    monkeypatch.setattr(manage.webbrowser, "open", visits.append)
    monkeypatch.setattr(
        manage.getpass, "getpass", lambda prompt: code[:4] + " " + code[4:]
    )

    def capture(settings, message):
        assert settings.smtp_password.get_secret_value() == code
        assert code not in message.as_string()
        attempts.append(message["To"])
        return outcome

    monkeypatch.setattr("app.mail.submit", capture)
    if outcome == "accepted":
        manage.configure_gmail(cfg)
        assert dotenv_values(path) == {"KEEP_ME": "unchanged", "SMTP_PASSWORD": code}
        with pytest.raises(SystemExit, match="already exists"):
            manage.configure_gmail(cfg)
    else:
        with pytest.raises(SystemExit, match=outcome):
            manage.configure_gmail(cfg)
        assert path.read_text() == original
    assert attempts == [cfg.contact_receiver_email]
    assert visits == ["https://myaccount.google.com/apppasswords"]
    assert code not in str(capsys.readouterr())


def test_provision_existing(db, client, cfg):
    data = register(client)
    cfg.admin_email = data["email"]
    original = db.users.find_one()
    with pytest.raises(HTTPException):
        provision(db, cfg, farmer(2)["password"])
    assert db.users.find_one() == original
    assert provision(db, cfg, data["password"]) == "Administrator provisioned"
    assert client.get("/api/auth/me").status_code == 401
    assert provision(db, cfg, data["password"]) == "Already provisioned"
    row = db.users.find_one()
    assert db.users.count_documents({}) == 1
    for k in ("password_hash", "farm", "_id", "verified", "preferences"):
        assert row[k] == original[k]
    assert row["role"] == "admin"
    check_admin(cfg, data["password"])


def test_provision_new(db, cfg):
    data = farmer()
    cfg.admin_email = data.pop("email")
    password = data.pop("password")
    provision(db, cfg, password, data)
    assert db.users.find_one()["password_hash"].startswith("$argon2id$")
    assert provision(db, cfg, password) == "Already provisioned"
    check_admin(cfg, password)


@pytest.fixture
def outbox(cfg, monkeypatch):
    cfg.smtp_host = "mock.invalid"
    cfg.smtp_user = cfg.smtp_from = "sender@example.com"
    cfg.contact_receiver_email = "team@example.com"
    cfg.smtp_password = SecretStr("test")
    sent = []
    monkeypatch.setattr("app.mail.smtp", lambda settings, msg: sent.append(msg))
    return sent


def link(message, cfg, kind):
    body = message.get_body(("plain",)).get_content().strip()
    prefix = cfg.frontend_url + "/" + kind + "#token="
    assert prefix in body and prefix in message.get_body(("html",)).get_content()
    return body.split(prefix)[1]


def test_verification_limits_and_expiry(client, db, cfg, outbox):
    register(client)
    token = link(outbox.pop(), cfg, "verify-account")
    row = db.password_reset_tokens.find_one()
    assert row["token_hash"] == digest(token) and token not in str(row)
    assert abs((row["expires_at"] - row["created_at"]).total_seconds() - 86400) < 5
    assert client.put("/api/preferences", json={"email": True}).status_code == 403
    resend = "/api/auth/request-verification"
    verify = "/api/auth/verify"
    assert client.post(resend).status_code == 429
    assert not outbox
    assert client.post(verify, json={"token": "invalid"}).status_code == 400
    db.password_reset_tokens.update_one(
        {}, {"$set": {"expires_at": now() - timedelta(seconds=1)}}
    )
    assert client.post(verify, json={"token": token}).status_code == 400
    db.users.update_one(
        {}, {"$set": {"verification_sent_at": now() - timedelta(minutes=2)}}
    )
    assert client.post(resend).is_success
    body = {"token": link(outbox.pop(), cfg, "verify-account")}
    assert client.post(verify, json=body).is_success
    assert client.post(verify, json=body).status_code == 400
    assert client.post(resend).status_code == 409
    assert client.put("/api/preferences", json={"email": True}).is_success
    assert client.get("/api/auth/me").json()["verified"]


def test_reset_privacy_and_expiry(client, db, cfg, outbox):
    account = register(client)
    verification = outbox.pop()
    url = "/api/auth/forgot-password"
    unknown = client.post(url, json={"email": "unknown@example.com"})
    assert not outbox
    known = client.post(url, json={"email": account["email"]})
    assert unknown.status_code == known.status_code == 200
    assert unknown.json() == known.json()
    assert client.post(url, json={"email": account["email"]}).json() == known.json()
    assert len(outbox) == 1
    reset = "/api/auth/reset-password"
    password = farmer(2)["password"]
    for token in ("invalid", link(verification, cfg, "verify-account")):
        assert (
            client.post(reset, json={"token": token, "password": password}).status_code
            == 400
        )
    token = link(outbox.pop(), cfg, "reset-password")
    row = db.password_reset_tokens.find_one({"token_hash": digest(token)})
    assert token not in str(row)
    assert abs((row["expires_at"] - row["created_at"]).total_seconds() - 900) < 5
    assert (
        client.post(reset, json={"token": token, "password": "weak"}).status_code == 422
    )
    db.password_reset_tokens.update_one(
        {"_id": row["_id"]}, {"$set": {"expires_at": now() - timedelta(seconds=1)}}
    )
    assert (
        client.post(reset, json={"token": token, "password": password}).status_code
        == 400
    )
    assert login(client, account).is_success


def test_primary_protection_and_indexes(client, cfg, db):
    assert client.post("/api/auth/register", json=farmer(9)).status_code == 409
    assert (
        client.post(
            "/api/auth/register", json={**farmer(), "password": "weak"}
        ).status_code
        == 422
    )
    staff(client, db)
    assert client.delete("/api/users/me").status_code == 403
    primary = client.get("/api/auth/me").json()["id"]
    secondary = farmer(3)
    cfg.admin_email = secondary.pop("email")
    password = secondary.pop("password")
    provision(db, cfg, password, secondary)
    credentials = {"email": cfg.admin_email, "password": password}
    cfg.admin_email = farmer(9)["email"]
    assert login(client, credentials, True).is_success
    for edit in ({"role": "farmer"}, {"status": "Suspended"}):
        assert client.patch("/api/admin/users/" + primary, json=edit).status_code == 409
    assert db.password_reset_tokens.index_information()["token_hash_1"]["unique"]
    assert (
        db.password_reset_tokens.index_information()["expires_at_1"][
            "expireAfterSeconds"
        ]
        == 0
    )
    assert all(
        "expireAfterSeconds" not in i for i in db.users.index_information().values()
    )


@pytest.fixture
def contact():
    return {
        "name": "Visitor",
        "email": "visitor@example.com",
        "phone": "03001234567",
        "subject": "Question",
        "message": "Please help <example>.",
    }


def test_contact_deduplication(client, cfg, db, outbox, contact):
    url = "/api/contact"
    for bad in (
        {"email": "invalid"},
        {"subject": "Hi\r\nCc: other@example.com"},
        {"message": ""},
    ):
        assert client.post(url, json={**contact, **bad}).status_code == 422
    assert not outbox
    receipt = client.post(url, json=contact).json()
    assert client.post(url, json=contact).json() == receipt
    assert db.contact_messages.count_documents({}) == 1
    notification, confirmation = outbox
    assert notification["Reply-To"] == contact["email"] == confirmation["To"]
    assert notification["To"] == cfg.contact_receiver_email
    assert receipt["id"] in notification.get_body(("plain",)).get_content()
    assert "&lt;example&gt;" in notification.get_body(("html",)).get_content()
    assert db.contact_messages.find_one()["confirmation"] == "accepted"


def test_contact_retry_and_uncertain_submission(
    client, db, monkeypatch, outbox, contact
):
    staff(client, db)

    def fail(cfg, msg):
        raise OSError()

    monkeypatch.setattr("app.mail.smtp", fail)
    row = client.post("/api/contact", json=contact).json()
    assert row["delivery"] == "failed"
    path = "/api/admin/contact-messages/" + row["id"] + "/retry"
    monkeypatch.setattr("app.mail.smtp", lambda cfg, msg: outbox.append(msg))
    assert client.post(path).json()["delivery"] == "accepted"
    assert client.post(path).status_code == 409
    assert len(outbox) == 1

    def uncertain(cfg, msg):
        raise SubmissionUnknown()

    monkeypatch.setattr("app.mail.smtp", uncertain)
    row = client.post(
        "/api/contact", json={**contact, "subject": "Another question"}
    ).json()
    assert row["delivery"] == "unknown"
    assert (
        client.post("/api/admin/contact-messages/" + row["id"] + "/retry").status_code
        == 409
    )
    assert db.contact_messages.count_documents({}) == 2
    assert db.contact_messages.count_documents({"confirmation": "skipped"}) == 1


def test_storage_failure_prevents_submission(client, monkeypatch, outbox, contact):
    def unavailable(*args, **kwargs):
        raise AutoReconnect("private driver diagnostics")

    monkeypatch.setattr("app.records.insert", unavailable)
    result = client.post("/api/contact", json=contact)
    assert result.status_code == 503
    assert result.json() == {"detail": "Database operation failed."}
    assert not outbox


def test_missing_smtp_and_failed_verification(client, db, cfg, monkeypatch):
    data = register(client)
    assert client.post("/api/auth/request-verification").status_code == 503
    for address in (data["email"], "unknown@example.com"):
        assert (
            client.post(
                "/api/auth/forgot-password", json={"email": address}
            ).status_code
            == 503
        )
    assert not db.password_reset_tokens.find_one()
    cfg.smtp_host = "mock.invalid"
    cfg.smtp_user = cfg.smtp_from = "sender@example.com"
    cfg.smtp_password = SecretStr("test")

    def reject(settings, message):
        raise OSError()

    monkeypatch.setattr("app.mail.smtp", reject)
    assert client.post("/api/auth/request-verification").status_code == 503
    assert db.password_reset_tokens.find_one()["used"]
    assert not db.users.find_one()["verified"]
