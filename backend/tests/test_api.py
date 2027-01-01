import base64
import io
import secrets
from datetime import timedelta

from fastapi.testclient import TestClient
from PIL import Image

from app.auth import create_user
from app.config import mongo_uri
from app.database import initialize, now, oid
from app.main import create_app
from app.schemas import Register
from app.security import COOKIE


def farmer(n=1):
    return {
        "name": "Field User",
        "email": f"user{n}@example.com",
        "password": "TestOnly!" + secrets.token_hex(6) + "7",
        "mobile": f"03000000{n:03}",
        "district": "Bahawalpur",
    }


def register(c, n=1):
    data = farmer(n)
    response = c.post("/api/auth/register", json=data)
    assert response.status_code == 201, response.text
    assert response.json()["role"] == "farmer"
    assert "password" not in response.text
    assert "HttpOnly" in response.headers["set-cookie"]
    return data


def login(c, data, admin=False):
    return c.post(
        "/api/auth/login",
        json={
            "identifier": data["email"],
            "password": data["password"],
            "admin": admin,
        },
    )


def staff(c, db):
    data = farmer(9)
    create_user(db, Register(**data), "admin")
    assert login(c, data, True).is_success


def photo():
    buf = io.BytesIO()
    Image.new("RGB", (10, 10)).save(buf, "PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()


def test_health_and_indexes(client, db):
    initialize(db)
    initialize(db)
    assert db.command("ping")["ok"] == 1
    assert db.users.index_information()["email_1"]["unique"]
    assert (
        db.user_sessions.index_information()["expires_at_1"]["expireAfterSeconds"] == 0
    )
    assert client.get("/api/health").is_success
    result = client.get("/api/health/services").json()
    assert result["database"]["status"] == "Connected"
    assert (
        result["weather"] == result["chatbot"] == result["inference"] == "Not Connected"
    )
    assert client.get("/openapi.json").is_success
    assert client.get("/api/diseases").json()["total"] == 0


def test_unconfigured(cfg):
    from pydantic import SecretStr

    cfg.mongodb_uri = SecretStr("")
    with TestClient(create_app(cfg)) as c:
        assert (
            c.get("/api/health/database").json()["status"] == "Configuration required"
        )
        assert c.post("/api/auth/register", json=farmer()).status_code == 503


def test_registration(client):
    data = register(client)
    assert (
        client.post("/api/auth/register", json={**data, "role": "admin"}).status_code
        == 422
    )
    assert (
        client.post(
            "/api/auth/register", json={**farmer(2), "email": data["email"].upper()}
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/auth/register",
            json={**farmer(3), "mobile": "+92" + data["mobile"][1:]},
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api/auth/login", json={"identifier": {}, "password": data["password"]}
        ).status_code
        == 422
    )


def test_session_and_expiry(client, db):
    assert client.get("/api/auth/me").status_code == 401
    data = register(client)
    cookie = client.cookies.get(COOKIE)
    assert client.post("/api/auth/logout").is_success
    assert client.get("/api/auth/me").status_code == 401
    client.cookies.set(COOKIE, cookie)
    assert client.get("/api/auth/me").status_code == 401
    client.cookies.clear()
    assert login(client, {**data, "password": "incorrect"}).status_code == 401
    assert login(client, data).is_success
    db.user_sessions.update_many(
        {}, {"$set": {"expires_at": now() - timedelta(minutes=2)}}
    )
    assert client.get("/api/auth/me").status_code == 401


def test_profile_and_persistence(client, cfg):
    data = register(client)
    assert client.put(
        "/api/profile",
        json={"name": "Field User", "district": "Bahawalpur", "acres": "6"},
    ).is_success
    assert client.patch("/api/users/me", json={"name": "Updated"}).is_success
    with TestClient(create_app(cfg)) as other:
        assert login(other, data).is_success
        assert other.get("/api/profile").json()["acres"] == "6"
        assert other.get("/api/users/me").json()["name"] == "Updated"


def test_change_password(client):
    data = register(client)
    password = farmer(4)["password"]
    assert client.put(
        "/api/users/me/password",
        json={"current_password": data["password"], "password": password},
    ).is_success
    assert login(client, data).status_code == 401
    assert login(client, {**data, "password": password}).is_success


def test_reset(client, monkeypatch):
    data = register(client)
    captured = []
    cfg = client.app.state.settings
    from pydantic import SecretStr

    cfg.smtp_user = "test@example.com"
    cfg.smtp_password = SecretStr("test")
    cfg.smtp_host = "localhost"
    cfg.smtp_from = "test@example.com"

    class Mail:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def starttls(self, **kwargs):
            pass

        def close(self):
            pass

        def login(self, *args):
            pass

        def send_message(self, msg):
            captured.append(
                msg.get_body(("plain",)).get_content().split("#token=")[1].strip()
            )

    monkeypatch.setattr("app.mail.smtplib.SMTP", Mail)
    assert client.post("/api/auth/request-verification").is_success
    assert client.post("/api/auth/verify", json={"token": captured.pop()}).is_success
    assert client.post(
        "/api/auth/forgot-password", json={"email": data["email"]}
    ).is_success
    body = {"token": captured.pop(), "password": farmer(2)["password"]}
    assert client.post("/api/auth/reset-password", json=body).is_success
    assert client.post("/api/auth/reset-password", json=body).status_code == 400
    assert client.get("/api/auth/me").status_code == 401


def test_private_crud(client, db):
    register(client)
    item = client.post(
        "/api/detections", json={"type": "soil", "image": photo()}
    ).json()
    assert item["prediction"] is None and item["confidence"] is None
    url = "/api/detections/" + item["id"]
    assert client.patch(url, json={"manual": "Clay"}).json()["prediction"] == "Clay"
    assert client.post(
        "/api/recommendations",
        json={"type": "crop", "title": "Plan", "content": "Field notes"},
    ).is_success
    assert (
        client.post(
            "/api/feedback",
            json={
                "type": "General",
                "content": "Helpful tool",
                "rating": 5,
                "analysis": item["id"],
            },
        ).status_code
        == 201
    )
    register(client, 2)
    assert client.get("/api/feedback/me").json()["total"] == 0
    assert client.get("/api/recommendations").json()["total"] == 0
    assert client.get(url).status_code == client.delete(url).status_code == 404
    new = client.post("/api/detections", json={"type": "leaf", "image": photo()}).json()
    assert client.delete("/api/detections/" + new["id"]).is_success
    assert db.detections.find_one({"_id": oid(new["id"])})["deleted_at"]


def test_admin(client, db):
    assert client.get("/api/admin/dashboard").status_code == 401
    register(client)
    owner = client.get("/api/auth/me").json()["id"]
    assert client.get("/api/admin/users").status_code == 403
    staff(client, db)
    assert client.get("/api/admin/dashboard").json()["users"] == 2
    assert client.patch(
        "/api/admin/users/" + owner, json={"status": "Suspended"}
    ).is_success
    assert client.get("/api/admin/activity-logs?pageSize=1").json()["total"] >= 4
    assert "hash" not in client.get("/api/admin/users").text
    assert client.post(
        "/api/admin/diseases",
        json={
            "name": "Leaf condition",
            "source": "Review",
            "symptoms": "Spots",
            "treatment": "Consult expert",
        },
    ).is_success
    assert client.get("/api/diseases").json()["total"] == 1


def test_contact(client, db):
    data = {
        "name": "Visitor",
        "phone": "03001234567",
        "email": "visitor@example.com",
        "subject": "Farm",
        "message": "Contact the team.",
    }
    assert client.post("/api/contact", json={**data, "phone": "abc"}).status_code == 422
    item = client.post("/api/contact", json=data).json()
    assert (
        item["delivery"] == db.contact_messages.find_one()["delivery"] == "unconfigured"
    )
    assert (
        client.patch(
            "/api/contact/" + item["id"] + "/delivery", json={"status": "accepted"}
        ).status_code
        == 404
    )
    staff(client, db)
    result = client.get("/api/admin/contact-messages").json()["items"][0]
    assert result["delivery"] == "unconfigured" and "receipt_hash" not in result
    assert client.patch(
        "/api/admin/contact-messages/" + item["id"], json={"status": "Read"}
    ).is_success


def test_origin_and_encoding(client):
    assert (
        client.post(
            "/api/auth/login", headers={"Origin": "https://example.org"}, json={}
        ).status_code
        == 403
    )
    assert "%40%2F%3A%23%25" in mongo_uri(
        "cluster0.example.mongodb.net", "user", "@/:#%"
    )
    for _ in range(5):
        client.post("/api/auth/forgot-password", json={"email": "mail@example.com"})
    assert (
        client.post(
            "/api/auth/forgot-password", json={"email": "mail@example.com"}
        ).status_code
        == 429
    )
