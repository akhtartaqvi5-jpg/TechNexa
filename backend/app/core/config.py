"""Application configuration.

Values come from environment variables where it matters. The defaults are
safe for local development and require no extra setup.
"""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

# backend/ — two levels above app/core/config.py
BACKEND_DIR = Path(__file__).resolve().parents[2]

# Load backend/.env when it exists. Existing environment variables win.
load_dotenv(BACKEND_DIR / ".env")

DATA_DIR = BACKEND_DIR / "data"
DEFAULT_DATABASE_URL = f"sqlite:///{(DATA_DIR / 'technexa.db').as_posix()}"


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the TechNexa API."""

    app_name: str = "TechNexa API"
    app_version: str = "0.2.0"
    api_prefix: str = "/api"
    database_url: str = os.getenv("DATABASE_URL", DEFAULT_DATABASE_URL)
    cors_origins: tuple[str, ...] = (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    )


settings = Settings()
