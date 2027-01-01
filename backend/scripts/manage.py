import argparse
import getpass
import re
import secrets
import sys
import webbrowser

from dotenv import dotenv_values, set_key
from fastapi import HTTPException
from pydantic import SecretStr, ValidationError
from pymongo.errors import DuplicateKeyError, PyMongoError

from app.auth import create_user
from app.config import ROOT, Settings, mongo_uri
from app.database import Database, log_action, now
from app.documents import SCHEMAS
from app.schemas import Register
from app.security import check_password, revoke

from .reference import seed


def configure(command):
    path = ROOT / ".env"
    if not path.exists():
        path.write_text((ROOT / ".env.example").read_text())
    config = dotenv_values(path)
    if not config.get("JWT_SECRET_KEY"):
        set_key(path, "JWT_SECRET_KEY", secrets.token_urlsafe(64))
    if command == "atlas":
        if (
            config.get("MONGODB_URI")
            and input("Replace existing MongoDB URI? Type YES: ") != "YES"
        ):
            return
        host = input("Cluster0 hostname (cluster0.xxxxx.mongodb.net): ").strip()
        user = input("Database username [agro_admin]: ").strip() or "agro_admin"
        password = getpass.getpass("Atlas database password (hidden): ")
        if not password:
            raise SystemExit("Password required.")
        set_key(path, "MONGODB_URI", mongo_uri(host, user, password))
    print("Environment prepared.")


def provision(db, cfg, password, new_account=None):
    """Local CLI only. Never assign a role based on an email match at login."""
    existing = db.users.find_one({"email": cfg.admin_email})
    if existing:
        check_password(existing, password)
        if existing["status"] != "Active" or existing.get("deleted_at"):
            raise SystemExit("Inactive account. No changes made.")
        if existing["role"] == "admin":
            return "Already provisioned"
        row = db.users.find_one_and_update(
            {
                "_id": existing["_id"],
                "email": cfg.admin_email,
                "role": "farmer",
                "status": "Active",
                "auth_version": existing["auth_version"],
            },
            {
                "$set": {"role": "admin", "updated_at": now()},
                "$inc": {"auth_version": 1},
            },
            return_document=True,
        )
        if not row:
            raise SystemExit("Account changed during provisioning. Run again.")
        revoke(db, row)
    else:
        if not new_account:
            raise SystemExit("Account missing. Run again.")
        row = create_user(
            db,
            Register(**new_account, email=cfg.admin_email, password=password),
            "admin",
        )
    log_action(db, row, "Provisioned administrator", row["_id"])
    return "Administrator provisioned"


def check_admin(cfg, password):
    from fastapi.testclient import TestClient

    from app.main import create_app

    with TestClient(create_app(cfg), base_url="https://local.test") as client:
        login = client.post(
            "/api/auth/login",
            json={"identifier": cfg.admin_email, "password": password, "admin": True},
        )
        if not login.is_success:
            raise SystemExit("Administrator login check failed.")
        try:
            for path in ("dashboard", "users", "contact-messages", "detections"):
                if not client.get("/api/admin/" + path).is_success:
                    raise SystemExit("Administrator API check failed.")
        finally:
            result = client.post("/api/auth/logout")
        if (
            not result.is_success
            or client.get("/api/admin/dashboard").status_code != 401
        ):
            raise SystemExit("Logout check failed.")
    print(
        "Administrator sign-in, dashboard, users, messages, detections and logout verified."
    )


def admin_command(db, cfg):
    if not sys.stdin.isatty():
        raise SystemExit("Use an interactive terminal for hidden password entry.")
    profile = None
    if db.users.find_one({"email": cfg.admin_email}):
        password = getpass.getpass(
            "Current Agro Detector account password (hidden, unchanged): "
        )
    else:
        profile = {
            "name": input("Administrator name: "),
            "mobile": input("Pakistani mobile: "),
            "district": input("District: "),
        }
        password = getpass.getpass("New administrator password (hidden): ")
        if getpass.getpass("Confirm password: ") != password:
            raise SystemExit("Passwords differ.")
    try:
        print(provision(db, cfg, password, profile))
    except HTTPException:
        raise SystemExit("Account password check failed. No changes made.")
    check_admin(cfg, password)


def smtp_test(cfg):
    from app.mail import email, submit

    if not cfg.mail_ready:
        raise SystemExit("SMTP unavailable. Run the gmail setup command first.")
    status = submit(
        cfg,
        email(
            cfg,
            cfg.contact_receiver_email,
            "Agro Detector SMTP test",
            "This is a test of the Agro Detector email service.",
        ),
    )
    if status != "accepted":
        raise SystemExit(
            "SMTP test result: " + status + ". Check the inbox before retrying."
        )
    print("SMTP accepted the message. Check the recipient inbox and spam folder.")


def configure_gmail(cfg):
    path = ROOT / ".env"
    if not sys.stdin.isatty() or not path.is_file() or path.is_symlink():
        raise SystemExit("Use an interactive terminal with a local backend/.env file.")
    if cfg.smtp_password.get_secret_value() or dotenv_values(path).get("SMTP_PASSWORD"):
        raise SystemExit(
            "An SMTP password already exists. Use the smtp command to test it."
        )
    if (
        cfg.smtp_host != "smtp.gmail.com"
        or cfg.smtp_port != 587
        or not cfg.smtp_use_tls
        or not cfg.smtp_user
        or cfg.smtp_user.lower() != cfg.smtp_from.lower()
    ):
        raise SystemExit("Check Gmail STARTTLS and sender settings in backend/.env.")
    print("Agro Detector | Local Gmail setup")
    print("Sign in to Google as", cfg.smtp_user)
    print(
        "Create an App Password named Agro Detector. Enable 2-Step Verification if required."
    )
    print("This sends one test email to", cfg.contact_receiver_email)
    print("After Gmail accepts the message, the App Password is saved in backend/.env.")
    print(
        "Use only Google's generated App Password. Never enter your normal Google password."
    )
    url = "https://myaccount.google.com/apppasswords"
    print(url)
    webbrowser.open(url)
    while True:
        value = "".join(
            getpass.getpass("App Password (hidden, Enter alone cancels): ").split()
        )
        if not value:
            raise SystemExit("Cancelled. No changes made.")
        if re.fullmatch(r"[A-Za-z0-9]{16}", value):
            break
        print("Expected the 16 characters generated by Google.")
    cfg.smtp_password = SecretStr(value)
    smtp_test(cfg)
    if (
        not path.is_file()
        or path.is_symlink()
        or dotenv_values(path).get("SMTP_PASSWORD")
    ):
        raise SystemExit("SMTP settings changed during setup. No password saved.")
    set_key(path, "SMTP_PASSWORD", value)
    print("Gmail configured. Restart any running backend to load the new setting.")


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "command",
        choices=["setup", "atlas", "init", "seed", "admin", "check", "smtp", "gmail"],
    )
    command = parser.parse_args().command
    if command in ("setup", "atlas"):
        configure(command)
        if command == "setup":
            return
    if command == "gmail":
        configure_gmail(Settings())
        return
    if command == "smtp":
        smtp_test(Settings())
        return
    manager = Database(Settings())
    try:
        db = manager.connect()
        print("MongoDB ping and index initialization succeeded.")
        if command == "seed":
            print("New disease references:", seed(db))
        if command == "admin":
            admin_command(db, manager.settings)
        if command == "check":
            missing = SCHEMAS.keys() - set(db.list_collection_names())
            if missing:
                raise SystemExit(
                    "Missing required collections. Run the initialization command."
                )
            print("Verified application collections:", len(SCHEMAS))
            print(
                "Users:",
                db.users.count_documents({}),
                "Contact messages:",
                db.contact_messages.count_documents({}),
            )
    finally:
        manager.close()


if __name__ == "__main__":
    try:
        run()
    except (EOFError, KeyboardInterrupt):
        raise SystemExit("Cancelled.")
    except OSError:
        raise SystemExit("Local operation failed. Check file and terminal access.")
    except DuplicateKeyError:
        raise SystemExit("Email or mobile already registered.")
    except (ValidationError, ValueError):
        raise SystemExit(
            "Invalid settings or input. Check the hostname, mobile, email and password requirements."
        )
    except (HTTPException, PyMongoError):
        raise SystemExit(
            "MongoDB not ready. Check backend/.env, database credentials, Atlas network access and DNS."
        )
