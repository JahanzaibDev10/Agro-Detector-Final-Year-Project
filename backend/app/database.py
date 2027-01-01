from datetime import UTC, datetime
from threading import Lock

from bson import ObjectId
from fastapi import HTTPException, Request
from pymongo import DESCENDING, AsyncMongoClient, MongoClient
from pymongo.errors import PyMongoError

from .config import Settings
from .documents import SCHEMAS


def now():
    return datetime.now(UTC)


def oid(value):
    if not ObjectId.is_valid(value):
        raise HTTPException(404, "Record not found")
    return ObjectId(value)


def public(row):
    if row is None:
        raise HTTPException(404, "Record not found")
    return {
        ("id" if k == "_id" else k): str(v) if isinstance(v, ObjectId) else v
        for k, v in row.items()
        if k
        not in {
            "reset_sent_at",
            "verification_sent_at",
            "submission_key",
            "confirmation_key",
            "password_hash",
            "password",
            "image_key",
            "token_hash",
            "receipt_hash",
            "deleted_at",
            "auth_version",
            "reset_hash",
            "verification_hash",
            "verification_expires",
        }
    }


def initialize(db):
    db.command("ping")
    for key in ("email", "mobile"):
        db.users.create_index(key, unique=True)
    db.users.create_index([("role", 1), ("status", 1)])
    for name in (
        "detections",
        "recommendations",
        "feedback",
        "chat_history",
        "notifications",
        "weather_history",
        "user_sessions",
        "password_reset_tokens",
        "contact_messages",
        "activity_logs",
    ):
        db[name].create_index([("owner", 1), ("created_at", DESCENDING)])
        db[name].create_index("created_at")
    for name in ("user_sessions", "password_reset_tokens"):
        db[name].create_index("expires_at", expireAfterSeconds=0)
    db.password_reset_tokens.create_index("token_hash", unique=True)
    db.diseases.create_index("name", unique=True)
    db.dataset_versions.create_index("name", unique=True)
    db.datasets.create_index([("type", 1), ("review", 1)])
    db.models.create_index([("name", 1), ("version", 1)], unique=True)
    db.knowledge.create_index([("status", 1), ("category", 1)])
    db.settings.create_index("updated_at")
    db.contact_messages.create_index("status")
    # Existing records have neither field. Never backfill or purge their contents.
    indexes = db.contact_messages.index_information()
    for key in ("submission_key", "confirmation_key"):
        if key + "_1" not in indexes:
            conflict = next(
                db.contact_messages.aggregate(
                    [
                        {"$match": {key: {"$exists": True}}},
                        {"$group": {"_id": "$" + key, "n": {"$sum": 1}}},
                        {"$match": {"n": {"$gt": 1}}},
                        {"$limit": 1},
                    ]
                ),
                None,
            )
            if conflict:
                raise HTTPException(
                    503, "Contact index conflict. Review duplicate " + key + " fields."
                )
        db.contact_messages.create_index(key, unique=True, sparse=True)
    db.users.create_index("verified")
    db.activity_logs.create_index([("actor_role", 1), ("created_at", DESCENDING)])
    db.detections.create_index([("type", 1), ("prediction", 1)])


class Database:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.client = None
        self.db = None
        self.lock = Lock()
        self.monitor = None

    async def ping(self):
        # Keep health checks responsive while synchronous handlers process uploads and hashes.
        if self.monitor is None:
            uri = self.settings.mongodb_uri.get_secret_value()
            self.monitor = AsyncMongoClient(
                uri,
                tls=uri.startswith("mongodb+srv://"),
                maxPoolSize=3,
                serverSelectionTimeoutMS=4500,
                connectTimeoutMS=4500,
                socketTimeoutMS=4500,
                waitQueueTimeoutMS=4500,
            )
        return await self.monitor[self.settings.mongodb_database].command("ping")

    async def close_monitor(self):
        if self.monitor is not None:
            await self.monitor.close()
            self.monitor = None

    def connect(self):
        with self.lock:
            if self.db is not None:
                return self.db
            uri = self.settings.mongodb_uri.get_secret_value()
            if not uri:
                raise HTTPException(503, "Database configuration required")
            try:
                client = MongoClient(
                    uri,
                    tz_aware=True,
                    tls=uri.startswith("mongodb+srv://"),
                    waitQueueTimeoutMS=5000,
                    serverSelectionTimeoutMS=4500,
                    connectTimeoutMS=4500,
                    socketTimeoutMS=10000,
                    maxPoolSize=25,
                )
                db = client[self.settings.mongodb_database]
                try:
                    initialize(db)
                except Exception:
                    client.close()
                    raise
                self.client, self.db = client, db
                return db
            except (PyMongoError, ValueError, TypeError) as exc:
                raise HTTPException(503, "Database unavailable") from exc

    def close(self):
        if self.client is not None:
            self.client.close()
        self.client = self.db = None


def database(request: Request):
    return request.app.state.mongo.connect()


def log_action(db, user, action, target):
    stamp = now()
    insert(
        db,
        "activity_logs",
        {
            "owner": user["_id"],
            "admin": user["name"],
            "actor_role": user["role"],
            "action": action,
            "target": str(target),
            "date": stamp,
        },
    )


def insert(db, name, fields):
    stamp = now()
    doc = SCHEMAS[name].model_validate(
        {**fields, "created_at": stamp, "updated_at": stamp}
    )
    row = doc.model_dump(by_alias=True, exclude_unset=True)
    db[name].insert_one(row)
    return row


def change(db, name, query, fields):
    row = db[name].find_one_and_update(
        query, {"$set": {**fields, "updated_at": now()}}, return_document=True
    )
    if not row:
        raise HTTPException(404, "Record not found")
    return row
