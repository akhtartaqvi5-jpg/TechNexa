"""Application configuration.

Values come from environment variables where it matters. Secrets are never
hardcoded: JWT settings are read from backend/.env (or the process
environment), and production startup fails if the secret is missing or weak.
"""

import logging
import os
import secrets
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

logger = logging.getLogger(__name__)

# backend/ — two levels above app/core/config.py
BACKEND_DIR = Path(__file__).resolve().parents[2]

# Load backend/.env when it exists. Existing environment variables win.
load_dotenv(BACKEND_DIR / ".env")

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()

DATA_DIR = BACKEND_DIR / "data"
DEFAULT_DATABASE_URL = f"sqlite:///{(DATA_DIR / 'technexa.db').as_posix()}"

MIN_SECRET_LENGTH = 32
INSECURE_SECRETS = {
    "change-me",
    "changeme",
    "secret",
    "test-secret",
    "technexa-secret",
    "your-secret-key",
}


def _load_jwt_secret() -> str:
    """Read and validate the JWT signing secret.

    Development falls back to a random, process-local secret so the project
    still runs after a fresh clone. Production must provide a real secret.
    """
    secret = os.getenv("JWT_SECRET_KEY", "").strip()

    if not secret:
        if APP_ENV == "production":
            raise RuntimeError(
                "JWT_SECRET_KEY must be set when APP_ENV=production. "
                "Add a random secret to backend/.env."
            )
        logger.warning(
            "JWT_SECRET_KEY is not set; using an ephemeral development secret. "
            "Set it in backend/.env to keep sessions valid across restarts."
        )
        return secrets.token_urlsafe(48)

    if len(secret) < MIN_SECRET_LENGTH or secret.lower() in INSECURE_SECRETS:
        raise RuntimeError(
            "JWT_SECRET_KEY is insecure. Use a random value of at least "
            f"{MIN_SECRET_LENGTH} characters (for example: "
            'python -c "import secrets; print(secrets.token_urlsafe(48))").'
        )

    return secret


def _load_token_expiry_minutes() -> int:
    """Read the access-token lifetime in minutes (default: 60)."""
    raw_value = os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")

    try:
        minutes = int(raw_value)
    except ValueError as exc:
        raise RuntimeError("ACCESS_TOKEN_EXPIRE_MINUTES must be an integer.") from exc

    if not 5 <= minutes <= 1440:
        raise RuntimeError(
            "ACCESS_TOKEN_EXPIRE_MINUTES must be between 5 and 1440 minutes."
        )

    return minutes


def _load_max_upload_size_bytes() -> int:
    """Read the maximum accepted upload size (default: 10 MiB)."""
    raw_value = os.getenv("MAX_UPLOAD_SIZE_MB", "10")

    try:
        megabytes = int(raw_value)
    except ValueError as exc:
        raise RuntimeError("MAX_UPLOAD_SIZE_MB must be an integer.") from exc

    if not 1 <= megabytes <= 100:
        raise RuntimeError("MAX_UPLOAD_SIZE_MB must be between 1 and 100.")

    return megabytes * 1024 * 1024


def _load_uploads_dir() -> Path:
    """Return the private upload root, outside any public static directory."""
    raw_value = os.getenv("UPLOADS_DIR", "").strip()
    if raw_value:
        return Path(raw_value).expanduser().resolve()
    return (BACKEND_DIR / "uploads").resolve()


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the TechNexa API."""

    app_name: str = "TechNexa API"
    app_version: str = "0.5.0"
    app_env: str = APP_ENV
    api_prefix: str = "/api"
    database_url: str = os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)
    cors_origins: tuple[str, ...] = (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    )
    jwt_secret_key: str = _load_jwt_secret()
    access_token_expire_minutes: int = _load_token_expiry_minutes()
    max_upload_size_bytes: int = _load_max_upload_size_bytes()
    uploads_dir: Path = _load_uploads_dir()


settings = Settings()
