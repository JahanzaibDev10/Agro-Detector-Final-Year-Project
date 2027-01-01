from pathlib import Path
from typing import Literal
from urllib.parse import parse_qsl, quote, urlsplit

from pydantic import (
    AliasChoices,
    EmailStr,
    Field,
    SecretStr,
    TypeAdapter,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[1]


def mongo_uri(host: str, user: str, password: str) -> str:
    import re

    if not re.fullmatch(r"cluster0\.[a-zA-Z0-9-]+\.mongodb\.net", host, re.IGNORECASE):
        raise ValueError("Enter the Cluster0 SRV hostname only")
    return f"mongodb+srv://{quote(user, safe='')}:{quote(password, safe='')}@{host}/?retryWrites=true&w=majority&appName=AgroDetector"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / ".env", extra="ignore", hide_input_in_errors=True
    )
    mongodb_uri: SecretStr = SecretStr("")
    mongodb_database: str = Field("agro_detector_db", pattern=r"^[a-zA-Z0-9_-]{1,60}$")
    jwt_secret_key: SecretStr = Field(min_length=32)
    jwt_algorithm: Literal["HS256"] = "HS256"
    access_token_expire_minutes: int = Field(30, ge=1, le=120)
    frontend_url: str = "http://localhost:5173"
    app_env: Literal["development", "test", "production"] = "development"
    image_directory: Path = Path.home() / ".agro-detector" / "images"
    model_path: str = ""
    openweather_api_key: SecretStr = SecretStr("")
    dialogflow_project: str = ""
    image_storage_url: str = ""
    emailjs_service_id: str = ""
    emailjs_template_id: str = ""
    emailjs_public_key: SecretStr = SecretStr("")
    emailjs_private_key: SecretStr = SecretStr("")
    smtp_host: str = ""
    smtp_port: int = Field(587, ge=1, le=65535)
    smtp_use_tls: bool = True
    smtp_user: str = Field(
        "", validation_alias=AliasChoices("smtp_username", "smtp_user")
    )
    admin_email: EmailStr = "jahanzaibc03@gmail.com"
    contact_receiver_email: EmailStr = "jahanzaibc03@gmail.com"
    email_from_name: str = Field("Agro Detector", pattern=r"^[^\r\n]{1,80}$")
    backend_url: str = "http://localhost:8000"
    password_reset_token_expire_minutes: int = Field(15, ge=1, le=15)
    email_verification_token_expire_hours: int = Field(24, ge=1, le=24)
    smtp_password: SecretStr = SecretStr("")
    smtp_from: str = Field("", validation_alias=AliasChoices("email_from", "smtp_from"))

    @property
    def mail_ready(self):
        return bool(
            self.smtp_host
            and self.smtp_from
            and self.smtp_user
            and self.smtp_password.get_secret_value().strip()
        )

    @model_validator(mode="after")
    def validate_config(self):
        if not self.smtp_use_tls:
            raise ValueError("SMTP requires STARTTLS")
        self.admin_email = self.admin_email.lower()
        if self.smtp_password.get_secret_value() and not self.mail_ready:
            raise ValueError("Incomplete SMTP configuration")
        if self.smtp_from:
            self.smtp_from = TypeAdapter(EmailStr).validate_python(self.smtp_from)
        if self.smtp_host.lower() == "smtp.gmail.com":
            if self.smtp_port != 587:
                raise ValueError("Gmail STARTTLS requires port 587")
            if self.smtp_user:
                self.smtp_user = TypeAdapter(EmailStr).validate_python(self.smtp_user)
        url = urlsplit(self.frontend_url)
        if (
            not url.hostname
            or url.scheme not in ("http", "https")
            or url.path
            or url.query
            or url.fragment
            or url.username is not None
            or "\\" in self.frontend_url
            or any(c.isspace() for c in self.frontend_url)
        ):
            raise ValueError("FRONTEND_URL must be an exact origin")
        uri = self.mongodb_uri.get_secret_value()
        if uri and not uri.startswith(("mongodb+srv://", "mongodb://")):
            raise ValueError("Invalid MongoDB URI")
        if uri:
            target = urlsplit(uri)
            if self.app_env != "test":
                import re

                if (
                    target.scheme != "mongodb+srv"
                    or not re.fullmatch(
                        r"cluster0\.[a-z0-9-]+\.mongodb\.net", target.hostname or ""
                    )
                    or not target.password
                    or not target.username
                ):
                    raise ValueError("Expected Cluster0 SRV credentials")
            for k, v in parse_qsl(target.query):
                if (
                    k.lower() in {"tls", "ssl"}
                    and v.lower() != "true"
                    or k.lower()
                    in {
                        "tlsinsecure",
                        "tlsallowinvalidcertificates",
                        "tlsallowinvalidhostnames",
                        "tlsdisableocspendpointcheck",
                        "tlsdisablecertificaterevocationcheck",
                    }
                ):
                    raise ValueError("Unsafe TLS options")
        if self.app_env == "production" and (not uri or url.scheme != "https"):
            raise ValueError("Production requires MongoDB and HTTPS")
        return self
