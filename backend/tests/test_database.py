"""SQLite connection pragmas used by the deployment configuration."""

from sqlalchemy import text

from app.database.connection import engine


def test_sqlite_uses_wal_journal_mode():
    with engine.connect() as connection:
        mode = connection.execute(text("PRAGMA journal_mode")).scalar()

    assert mode is not None
    assert mode.lower() == "wal"


def test_sqlite_has_a_busy_timeout():
    with engine.connect() as connection:
        timeout = connection.execute(text("PRAGMA busy_timeout")).scalar()

    assert timeout is not None
    assert timeout >= 5000
