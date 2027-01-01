"""Explicit Atlas integration check. All writes share one always-aborted transaction."""

import secrets
from functools import partial
from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import Settings
from app.database import Database, database
from app.main import create_app

from .manage import provision


class Transaction:
    """Bind every allowed collection operation to the test session, fail closed."""

    def __init__(self, db, session):
        self.db = db
        self.session = session

    def __getattr__(self, name):
        return self[name]

    def __getitem__(self, name):
        collection = self.db[name]
        session = self.session

        class Scoped:
            def __getattr__(self, method):
                if (
                    method
                    not in {
                        "find_one",
                        "find",
                        "count_documents",
                        "aggregate",
                        "insert_one",
                        "update_one",
                        "update_many",
                        "find_one_and_update",
                    }
                    or not session.in_transaction
                ):
                    raise RuntimeError("Outside test transaction")
                return partial(getattr(collection, method), session=session)

        return Scoped()


def require(ok):
    if not ok:
        raise RuntimeError("Unexpected result")


def run():
    cfg = Settings()
    db_manager = Database(cfg)
    db = db_manager.connect()
    label = secrets.token_hex(10)
    admin = f"admin-{label}@example.com"
    farmer = f"farmer-{label}@example.com"
    cfg.admin_email = admin
    cfg.smtp_host = "mock.invalid"
    cfg.smtp_from = cfg.smtp_user = cfg.contact_receiver_email = admin
    cfg.smtp_password = SecretStr(secrets.token_urlsafe())
    password = "Aa9!" + secrets.token_urlsafe()
    new_password = "Bb8!" + secrets.token_urlsafe()
    mail = []
    accounts = [farmer, admin]

    def capture(settings, message):
        mail.append(message.get_body(("plain",)).get_content().strip())

    def profile():
        return {
            "mobile": "03" + str(secrets.randbelow(10**9)).zfill(9),
            "name": "Isolated integration check",
            "district": "Test",
        }

    try:
        require(not db.users.find_one({"email": {"$in": accounts}}))
        with db_manager.client.start_session() as session:
            session.start_transaction()
            try:
                scoped = Transaction(db, session)
                app = create_app(cfg)
                app.dependency_overrides[database] = lambda: scoped
                # No lifespan here. All database operations must go through the scoped dependency.
                client = TestClient(app, base_url="https://local.test")

                def call(path, data=None, method="post", status=200):
                    response = client.request(method, "/api/" + path, json=data)
                    require(response.status_code == status)
                    return response.json()

                with (
                    patch("app.mail.smtp", capture),
                    patch.object(
                        app.state.mongo,
                        "connect",
                        side_effect=RuntimeError("Unscoped operation"),
                    ),
                ):
                    call("admin/dashboard", method="get", status=401)
                    u = call(
                        "auth/register",
                        dict(**profile(), email=farmer, password=password),
                        status=201,
                    )
                    require(not u["verified"] and u["role"] == "farmer")
                    u_id = scoped.users.find_one({"email": farmer})["_id"]
                    call("admin/dashboard", method="get", status=403)
                    call("auth/verify", {"token": mail.pop().split("#token=")[1]})
                    require(call("auth/me", method="get")["verified"])
                    call("auth/forgot-password", {"email": farmer})
                    require(
                        scoped.password_reset_tokens.count_documents({"email": farmer})
                        == 2
                    )
                    call(
                        "auth/reset-password",
                        {
                            "token": mail.pop().split("#token=")[1],
                            "password": new_password,
                        },
                    )
                    call("auth/me", method="get", status=401)
                    call("auth/login", {"identifier": farmer, "password": new_password})
                    contact = {
                        "name": "Transaction check",
                        "phone": "03000000000",
                        "email": farmer,
                        "subject": label,
                        "message": "Isolated transaction check.",
                    }
                    receipt = call("contact", contact, status=201)
                    require(receipt["delivery"] == "accepted" and len(mail) == 2)
                    call("auth/logout")
                    require(
                        scoped.user_sessions.count_documents(
                            {"owner": u_id, "revoked": False}
                        )
                        == 0
                    )
                    print(
                        "PASS Atlas registration, farmer RBAC, verification, reset, new login and contact with captured mail"
                    )
                    provision(scoped, cfg, password, profile())
                    admin_id = scoped.users.find_one({"email": admin})["_id"]
                    call(
                        "auth/login",
                        {"identifier": admin, "password": password, "admin": True},
                    )
                    stats = call("admin/dashboard", method="get")
                    require(
                        stats["users"]
                        == scoped.users.count_documents({"deleted_at": None})
                        and stats["verified"] >= 1
                    )
                    call("admin/users", method="get")
                    call("admin/detections", method="get")
                    call("admin/contact-messages", method="get")
                    call("admin/users/" + u["id"], {"status": "Suspended"}, "patch")
                    call("admin/users/" + u["id"], {"status": "Active"}, "patch")
                    call(
                        "admin/contact-messages/" + receipt["id"],
                        {"status": "Resolved"},
                        "patch",
                    )
                    call("auth/logout")
                    require(
                        scoped.user_sessions.count_documents(
                            {"owner": admin_id, "revoked": False}
                        )
                        == 0
                    )
                    call("admin/dashboard", method="get", status=401)
                    print(
                        "PASS Atlas disposable admin provisioning, login, totals, lists, suspension, reactivation, resolution and logout"
                    )
                client.close()
            finally:
                if session.in_transaction:
                    session.abort_transaction()
        require(not db.users.find_one({"email": {"$in": accounts}}))
        require(not db.contact_messages.find_one({"subject": label}))
        require(not db.password_reset_tokens.find_one({"email": farmer}))
        print("PASS transaction aborted. Test accounts, messages and tokens absent.")
    finally:
        db_manager.close()


if __name__ == "__main__":
    try:
        run()
    except Exception as exc:  # noqa: BLE001 - keep driver messages and URLs out of logs
        import traceback

        frames = [
            f.lineno
            for f in traceback.extract_tb(exc.__traceback__)
            if f.filename == __file__
        ]
        raise SystemExit(
            f"Atlas transaction check failed ({type(exc).__name__}, lines {frames}). No commit requested."
        )
