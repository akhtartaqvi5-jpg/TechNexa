"""Declarative base and database initialization helpers."""

from datetime import datetime, timezone

from sqlalchemy.orm import DeclarativeBase

from app.database.connection import engine
from app.database.migrations import apply_schema_updates


class Base(DeclarativeBase):
    """Base class shared by every SQLAlchemy model."""


def utc_now() -> datetime:
    """Return a timezone-aware UTC timestamp for model defaults."""
    return datetime.now(timezone.utc)


def init_db() -> None:
    """Create the SQLite database file and any missing tables.

    ``create_all`` is safe to run on every startup: existing tables and data
    are left untouched.
    """
    # Importing the models registers their tables on Base.metadata.
    import app.models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    apply_schema_updates()
