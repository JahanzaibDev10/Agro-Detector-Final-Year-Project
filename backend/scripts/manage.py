import argparse
import getpass
import secrets

from dotenv import dotenv_values, set_key
from fastapi import HTTPException
from pydantic import ValidationError
from pymongo.errors import DuplicateKeyError, PyMongoError

from app.auth import create_user
from app.config import ROOT, Settings, mongo_uri
from app.database import Database
from app.documents import SCHEMAS
from app.schemas import Register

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


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "command", choices=["setup", "atlas", "init", "seed", "admin", "check"]
    )
    command = parser.parse_args().command
    if command in ("setup", "atlas"):
        configure(command)
        if command == "setup":
            return
    manager = Database(Settings())
    try:
        db = manager.connect()
        print("MongoDB ping and index initialization succeeded.")
        if command == "seed":
            print("New disease references:", seed(db))
        if command == "admin":
            data = Register(
                name=input("Administrator name: "),
                email=input("Email: "),
                mobile=input("Pakistani mobile: "),
                district=input("District: "),
                password=getpass.getpass("Administrator password (hidden): "),
            )
            if getpass.getpass("Confirm password: ") != data.password:
                raise SystemExit("Passwords differ.")
            create_user(db, data, "admin")
            print("Administrator created.")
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
