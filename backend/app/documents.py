"""BSON write schemas. Server-assigned fields never appear in public input models."""

from typing import Literal

from bson import ObjectId
from pydantic import AwareDatetime, ConfigDict, Field

from . import schemas as s


class Document(s.Input):
    model_config = ConfigDict(arbitrary_types_allowed=True, hide_input_in_errors=True)
    id: ObjectId = Field(alias="_id", default_factory=ObjectId)
    created_at: AwareDatetime
    updated_at: AwareDatetime
    deleted_at: AwareDatetime | None = None


class Owned(Document):
    owner: ObjectId


class User(s.Account, Document):
    role: Literal["admin", "farmer"]
    password_hash: str = Field(pattern=r"^\$argon2id\$", repr=False)
    auth_version: int = Field(ge=0)
    created: AwareDatetime
    status: Literal["Active", "Suspended", "Deactivated"]
    verified: bool
    verification_sent_at: AwareDatetime | None = None
    reset_sent_at: AwareDatetime | None = None
    farm: s.Farm
    preferences: s.Preferences


class Session(Owned):
    version: int = Field(ge=0)
    revoked: bool
    expires_at: AwareDatetime


class AccountToken(Owned):
    version: int = Field(ge=0)
    kind: Literal["reset-password", "verify-account"]
    token_hash: str = Field(pattern="^[0-9a-f]{64}$", repr=False)
    email: s.Email
    expires_at: AwareDatetime
    used: bool


class Contact(s.Contact, Document):
    owner: ObjectId | None
    status: Literal["New", "Read", "Resolved"]
    delivery: Literal["pending", "accepted", "failed", "unconfigured", "unknown"]
    submission_key: str | None = None
    confirmation_key: str | None = None
    confirmation: (
        Literal["pending", "accepted", "failed", "unconfigured", "unknown", "skipped"]
        | None
    ) = None


class Photo(Document):
    image: str = Field(pattern=r"^/images/(datasets|detections)/[0-9a-f]{24}$")
    image_key: str = Field(pattern=r"^[0-9a-f]{48}\.jpg$", repr=False)
    image_bytes: int = Field(gt=0)
    width: int = Field(gt=0, le=1920)
    height: int = Field(gt=0, le=1920)


class Detection(Owned, Photo):
    type: Literal["soil", "leaf"]
    date: AwareDatetime
    saved: bool
    location: str
    model: str | None
    prediction: str | None
    confidence: float | None = Field(ge=0, le=100)
    status: Literal["Manual", "Awaiting inference"]


class Dataset(s.DatasetMetadata, Photo):
    pass


class Snapshot(Document):
    name: s.Text
    date: AwareDatetime
    count: int = Field(gt=0, le=5000)
    images: list[dict] = Field(min_length=1, max_length=5000)


class Notification(s.Alert, Owned):
    date: AwareDatetime
    read: bool
    muted: bool


class Feedback(s.Feedback, Owned):
    analysis: ObjectId | None = None
    name: s.Text
    date: AwareDatetime
    status: Literal["Pending", "Reviewed", "Resolved"]


class Recommendation(s.Recommendation, Owned):
    date: AwareDatetime


class Activity(Owned):
    actor_role: Literal["farmer", "admin"] | None = None
    date: AwareDatetime
    admin: s.Text
    action: s.Text
    target: s.Text


class Model(s.Model, Document):
    date: AwareDatetime


class Knowledge(s.Knowledge, Document):
    updated: AwareDatetime


class Conversation(s.Conversation, Owned):
    pass


class Weather(s.WeatherRecord, Owned):
    pass


class Disease(s.Disease, Document):
    pass


class Platform(s.Config, Document):
    id: Literal["platform"] = Field(alias="_id")


SCHEMAS = {
    "users": User,
    "user_sessions": Session,
    "password_reset_tokens": AccountToken,
    "detections": Detection,
    "datasets": Dataset,
    "dataset_versions": Snapshot,
    "feedback": Feedback,
    "contact_messages": Contact,
    "activity_logs": Activity,
    "notifications": Notification,
    "recommendations": Recommendation,
    "models": Model,
    "knowledge": Knowledge,
    "chat_history": Conversation,
    "weather_history": Weather,
    "diseases": Disease,
    "settings": Platform,
}
