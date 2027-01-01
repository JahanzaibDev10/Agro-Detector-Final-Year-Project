import base64
import io
import re
from typing import Annotated, Literal

from PIL import Image
from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_max_length=12000)


def required(s):
    if not s.strip():
        raise ValueError("Required")
    return s.strip()


def strong(s):
    if (
        len(s) < 8
        or len(s) > 128
        or not all(
            re.search(pattern, s)
            for pattern in ("[a-z]", "[A-Z]", "[0-9]", "[^A-Za-z0-9]")
        )
    ):
        raise ValueError("Weak password")
    return s


def mobile(s):
    if not re.fullmatch(r"(?:\+92|0092|0)3\d{9}", s):
        raise ValueError("Invalid mobile")
    return "0" + s[-10:]


def normalize(s):
    return s.strip().lower()


Text = Annotated[str, Field(max_length=160), AfterValidator(required)]
Phone = Annotated[str, AfterValidator(mobile)]
Email = Annotated[EmailStr, AfterValidator(normalize)]
Password = Annotated[str, AfterValidator(strong)]


class Account(Input):
    name: Text
    email: Email
    mobile: Phone
    district: Text


class Register(Account):
    password: Password


class Login(Input):
    identifier: Text
    password: str = Field(min_length=1, max_length=128)
    admin: bool = False
    remember: bool = False


class UpdateAccount(Input):
    name: Text | None = None
    email: Email | None = None
    mobile: Phone | None = None
    district: Text | None = None
    current_password: str | None = None


class ChangePassword(Input):
    current_password: str
    password: Password


class Recovery(Input):
    email: Email


class Reset(Input):
    token: Text
    password: Password


class Verify(Input):
    token: Text


class AdminUpdate(Input):
    status: Literal["Active", "Suspended"] | None = None
    role: Literal["farmer", "admin"] | None = None


class Farm(Input):
    name: Text
    district: Text
    tehsil: str = ""
    village: str = ""
    gps: str = ""
    acres: str = ""
    crop: str = ""
    language: Literal["English", "Urdu"] = "English"

    @field_validator("acres")
    @classmethod
    def acres_valid(cls, v):
        if v and not 0 < float(v) <= 1e8:
            raise ValueError("Invalid farm size")
        return v


class Preferences(Input):
    alerts: bool = True
    weather: bool = True
    analysis: bool = True
    email: bool = False
    training: bool = False
    context: bool = False


class Contact(Input):
    @field_validator("email", "name", "subject", mode="before")
    @classmethod
    def safe_headers(cls, v):
        if isinstance(v, str) and any(c in v for c in ("\r", "\n", "<", ">")):
            raise ValueError("Invalid header")
        return v

    name: Text
    email: Email
    phone: str = Field(max_length=30)
    subject: Text
    message: str = Field(max_length=5000)

    @model_validator(mode="after")
    def valid(self):
        if any(
            re.search(r"[\x00-\x1f\x7f]", value)
            for value in (self.name, self.subject, self.phone, self.email)
        ) or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", self.message):
            raise ValueError("Invalid characters")
        self.message = self.message.strip()
        if (
            len(self.message) < 10
            or len(self.name) < 2
            or not re.fullmatch(r"\+?[0-9]{7,15}", re.sub(r"[\s().-]", "", self.phone))
        ):
            raise ValueError("Invalid contact details")
        return self


class Feedback(Input):
    rating: int = Field(ge=1, le=5)
    content: Annotated[str, AfterValidator(required)]
    type: Text
    analysis: str = ""


class Recommendation(Input):
    type: Text
    title: Text
    content: Annotated[str, AfterValidator(required)]


class Disease(Input):
    name: Text
    symptoms: str
    treatment: str
    prevention: str = ""
    source: Text


class Alert(Input):
    title: Text
    severity: Literal["Low", "Medium", "High"]
    action: Text


class DetectionEdit(Input):
    saved: Literal[True] = True
    manual: Literal["Sandy", "Clay", "Loamy"] | None = None


class AlertEdit(Input):
    read: bool | None = None
    muted: bool | None = None


class Status(Input):
    status: Text


class Knowledge(Input):
    title: Text
    category: Text
    crop: str = ""
    soil: str = ""
    disease: str = ""
    language: str
    content: Annotated[str, AfterValidator(required)]
    source: str = ""
    reviewer: str = ""
    status: Literal[
        "Draft", "Pending", "Approved", "Retired", "Under review", "Pending review"
    ]

    @model_validator(mode="after")
    def reviewed(self):
        if self.status == "Approved" and not (
            self.source.strip() and self.reviewer.strip()
        ):
            raise ValueError("Source and reviewer required")
        return self


class Picture(Input):
    model_config = ConfigDict(str_max_length=4000000)
    image: str = Field(max_length=3500000)
    type: Literal["soil", "leaf"]

    @field_validator("image")
    @classmethod
    def valid_image(cls, v):
        try:
            prefix, data = v.split(",", 1)
            with Image.open(io.BytesIO(base64.b64decode(data, validate=True))) as im:
                if (
                    im.format not in ("JPEG", "PNG", "WEBP")
                    or prefix != f"data:image/{im.format.lower()};base64"
                    or im.width * im.height > 12000000
                ):
                    raise ValueError()
                im.verify()
        except Exception as exc:
            raise ValueError("Invalid image") from exc
        return v


class Detection(Picture):
    location: str = Field("", max_length=160)
    manual: Literal["Sandy", "Clay", "Loamy"] | None = None


class DatasetMetadata(Input):
    type: Literal["soil", "leaf"]
    label: Text
    district: Text
    tehsil: str
    village: str
    gps: str
    date: Text
    collector: str
    lighting: str
    source: Text
    review: Literal[
        "Pending", "Approved", "Rejected", "Needs correction", "Needs Correction"
    ]
    reviewer: str = ""
    version: Text
    field: str = ""
    fingerprint: str = ""


class Dataset(DatasetMetadata, Picture):
    @model_validator(mode="after")
    def metadata_length(self):
        if any(len(v) > 12000 for k, v in self if k != "image" and isinstance(v, str)):
            raise ValueError("Metadata too large")
        return self


class Version(Input):
    name: Text
    ids: list[str] = Field(min_length=1, max_length=5000)


class Model(Input):
    name: Text
    version: Text
    dataset: Text
    status: Literal["Active", "Retired", "Draft", "Candidate"]
    accuracy: float = Field(ge=0, le=100)
    precision: float = Field(ge=0, le=100)
    recall: float = Field(ge=0, le=100)
    f1: float = Field(ge=0, le=100)


class Config(Input):
    name: str = ""
    notice: str = ""


class ChatMessage(Input):
    id: Text
    role: Literal["user", "assistant"]
    text: str
    vote: str | None = None


class Conversation(Input):
    title: Text
    messages: list[ChatMessage] = Field(max_length=200)


class WeatherRecord(Input):
    location: Text
    temp: float
    humidity: float
    wind: float
    rain: float
    condition: Text
