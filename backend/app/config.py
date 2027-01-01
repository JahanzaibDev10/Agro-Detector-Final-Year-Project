from pathlib import Path
from typing import Literal
from urllib.parse import parse_qsl, quote, urlsplit

from pydantic import Field, SecretStr, model_validator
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
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_from: str = ""

    @model_validator(mode="after")
    def validate_config(self):
        url = urlsplit(self.frontend_url)
        if (
            not url.hostname
            or url.scheme not in ("http", "https")
            or url.path
            or url.query
            or url.fragment
            or url.username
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
