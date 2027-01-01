import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr, ValidationError

from app.config import Settings
from app.database import oid
from app.main import create_app
from app.security import COOKIE, hasher
from scripts.reference import seed

from .test_api import login, photo, register, staff


def test_restart_and_hash(cfg):
    with TestClient(create_app(cfg)) as c:
        data = register(c)
        user = c.app.state.mongo.db.users.find_one()
        assert user["password_hash"].startswith("$argon2id$")
        assert hasher.verify(user["password_hash"], data["password"])
        sid = c.cookies.get(COOKIE)
        assert c.put(
            "/api/profile",
            json={"name": "Farmer", "district": "Bahawalpur", "acres": "20"},
        ).is_success
        record = c.post(
            "/api/detections", json={"type": "leaf", "image": photo()}
        ).json()
    with TestClient(create_app(cfg)) as c:
        c.cookies.set(COOKIE, sid)
        assert c.get("/api/profile").json()["acres"] == "20"
        assert c.get("/api" + record["image"]).headers["content-type"] == "image/jpeg"
        assert c.get("/api/detections").json()["total"] == 1


def test_private_images(client, db):
    register(client)
    record = client.post(
        "/api/detections", json={"type": "soil", "image": photo()}
    ).json()
    assert "image_key" not in record
    doc = db.detections.find_one()
    assert doc["image"].startswith("/images/") and "base64" not in str(doc)
    url = "/api" + record["image"]
    assert client.get(url).headers["cache-control"] == "no-store"
    register(client, 2)
    assert client.get(url).status_code == 404
    staff(client, db)
    assert client.get(url).is_success
    metadata = {
        "type": "soil",
        "label": "Clay",
        "district": "Bahawalpur",
        "tehsil": "",
        "village": "",
        "gps": "",
        "date": "2027-01-01",
        "collector": "",
        "lighting": "",
        "source": "Local collection",
        "review": "Pending",
        "version": "v1",
    }
    dataset = "/api/admin/datasets"
    added = client.post(dataset, json={**metadata, "image": photo()})
    assert added.status_code == 201
    doc = added.json()
    assert client.put(
        dataset + "/" + doc["id"], json={**metadata, "review": "Approved"}
    ).is_success
    snapshot = client.post(
        "/api/admin/dataset-versions", json={"name": "first", "ids": [doc["id"]]}
    )
    assert snapshot.status_code == 201 and "image_key" not in snapshot.text
    assert client.get("/api" + doc["image"]).status_code == 200
    register(client, 3)
    assert client.get("/api" + doc["image"]).status_code == 403


def test_notification_and_access(client, db, cfg):
    data = register(client)
    owner = client.get("/api/auth/me").json()["id"]
    alert = client.get("/api/notifications").json()["items"][0]
    url = "/api/notifications/" + alert["id"] + "/read"
    assert client.patch(url, json={"read": True, "muted": True}).json()["read"]
    token = client.cookies.get(COOKIE)
    register(client, 2)
    assert client.patch(url, json={"read": False}).status_code == 404
    staff(client, db)
    staff_id = client.get("/api/auth/me").json()["id"]
    assert (
        client.patch(
            "/api/admin/users/" + staff_id, json={"role": "farmer"}
        ).status_code
        == 409
    )
    api = "/api/admin/users/" + owner
    assert client.post(
        api + "/notifications",
        json={"title": "Notice", "severity": "Low", "action": "Review profile"},
    ).is_success
    assert client.patch(api, json={"role": "admin"}).status_code == 403
    db.users.update_one({"role": "admin"}, {"$set": {"verified": True}})
    assert client.patch(api, json={"role": "admin"}).status_code == 409
    db.users.update_one({"_id": oid(owner)}, {"$set": {"verified": True}})
    assert client.patch(api, json={"role": "admin"}).is_success
    with TestClient(create_app(cfg)) as other:
        other.cookies.set(COOKIE, token)
        assert other.get("/api/admin/dashboard").status_code == 401
        other.cookies.clear()
        assert login(other, data, True).is_success
        assert other.get("/api/notifications").json()["total"] == 2
        assert client.patch(api, json={"status": "Suspended"}).is_success
        assert other.get("/api/admin/dashboard").status_code == 401
        assert login(other, data, True).status_code == 403
    assert db.users.find_one({"_id": oid(owner)})["status"] == "Suspended"


def test_reference_idempotence_and_stats(client, db):
    assert seed(db) == 3
    doc = db.diseases.find_one()
    db.diseases.update_one({"_id": doc["_id"]}, {"$set": {"source": "Reviewed"}})
    assert seed(db) == 0
    register(client)
    assert client.get("/api/diseases/" + str(doc["_id"])).json()["source"] == "Reviewed"
    staff(client, db)
    stats = client.get("/api/admin/dashboard").json()
    assert stats["diseases"] == 3 and stats["farmers"] == 1 and stats["active"] == 2
    assert stats["byDisease"] == []
    from app.documents import SCHEMAS

    assert set(db.list_collection_names()) == set(SCHEMAS)
    for name, model in SCHEMAS.items():
        for doc in db[name].find():
            model.model_validate(doc)


def test_contact_providers(client, db, monkeypatch):
    cfg = client.app.state.settings
    cfg.emailjs_public_key = SecretStr("test")
    cfg.emailjs_service_id = cfg.emailjs_template_id = "test"
    data = {
        "name": "Visitor",
        "email": "visitor@example.com",
        "phone": "03000000001",
        "subject": "Farm",
        "message": "A message for the team",
    }

    def accept(url, json, timeout):
        assert json["template_params"]["to_email"] == "jahanzaibc03@gmail.com"
        return httpx.Response(200, text="OK")

    monkeypatch.setattr("app.mail.httpx.post", accept)
    register(client)
    assert client.post("/api/contact", json=data).json()["delivery"] == "accepted"
    assert db.contact_messages.find_one()["owner"] == db.users.find_one()["_id"]
    cfg.smtp_host = "test"
    cfg.smtp_user = "test@example.com"
    cfg.smtp_password = SecretStr("test")
    cfg.smtp_from = "test@example.com"

    def fail(cfg, msg):
        assert msg["To"] in {"jahanzaibc03@gmail.com", data["email"]}
        raise OSError()

    monkeypatch.setattr("app.mail.smtp", fail)
    for n in range(4):
        data["subject"] = f"Farm {n}"
        assert client.post("/api/contact", json=data).json()["delivery"] == "failed"
    assert client.post("/api/contact", json=data).status_code == 429
    assert db.contact_messages.count_documents({}) == 5


def test_unavailable_services_and_tls(client, cfg):
    for route in ("weather/forecast", "weather/current"):
        assert client.get("/api/" + route).status_code == 503
    for route in ("analysis/leaf", "chat/message"):
        assert client.post("/api/" + route, json={}).status_code == 503
    for option in ("tls=false", "tlsInsecure=true", "tlsAllowInvalidHostnames=true"):
        with pytest.raises(ValidationError):
            Settings(
                _env_file=None,
                app_env="test",
                mongodb_uri=cfg.mongodb_uri.get_secret_value() + "&" + option,
                jwt_secret_key=cfg.jwt_secret_key,
            )


def test_admin_resources_and_chat(client, db):
    from app.documents import SCHEMAS

    farmer = register(client)
    conv = {
        "title": "Question",
        "messages": [{"id": "1", "role": "user", "text": "My farm"}],
    }
    assert client.post("/api/chat/conversations", json=conv).status_code == 201
    conv["messages"][0]["role"] = "assistant"
    assert client.post("/api/chat/conversations", json=conv).status_code == 422
    staff(client, db)
    assert client.put(
        "/api/admin/settings", json={"name": "Agro", "notice": "Welcome"}
    ).is_success
    knowledge = {
        "category": "Crops",
        "language": "English",
        "title": "Crop record",
        "content": "A reviewed test note",
        "status": "Approved",
        "source": "Test",
        "reviewer": "Reviewer",
    }
    assert client.post("/api/admin/knowledge-base", json=knowledge).status_code == 201
    model = {
        "name": "Soil",
        "version": "v1",
        "dataset": "Isolated",
        "status": "Draft",
        "accuracy": 0,
        "precision": 0,
        "recall": 0,
        "f1": 0,
    }
    assert client.post("/api/admin/models", json=model).status_code == 201
    assert login(client, farmer).is_success
    assert client.get("/api/knowledge-base").json()["total"] == 1
    assert client.get("/api/chat/conversations").json()["total"] == 1
    for name in ("knowledge", "chat_history", "models", "settings"):
        SCHEMAS[name].model_validate(db[name].find_one())
