"""Reusable SQLAlchemy engine, session factory, and FastAPI dependency."""

from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import DATA_DIR, DEFAULT_DATABASE_URL, settings

_is_sqlite = settings.database_url.startswith("sqlite")

if _is_sqlite and settings.database_url == DEFAULT_DATABASE_URL:
    # The default development data folder is created on demand. A custom
    # location (for example /var/data/technexa.db) must already exist: the
    # container entrypoint provisions the Render disk before startup. This
    # avoids silently creating an ephemeral /var/data directory when the disk
    # is not actually mounted.
    DATA_DIR.mkdir(parents=True, exist_ok=True)

engine = create_engine(
    settings.database_url,
    # SQLite connections are used by FastAPI's thread pool.
    connect_args={"check_same_thread": False} if _is_sqlite else {},
    # Hosted Postgres (Neon, Supabase, Render) drops idle connections. A
    # pre-ping replaces a dead connection instead of failing the request.
    pool_pre_ping=not _is_sqlite,
    echo=False,
)


if _is_sqlite:

    @event.listens_for(engine, "connect")
    def _configure_sqlite(dbapi_connection, _connection_record) -> None:
        """Apply SQLite pragmas to every new connection.

        - ``foreign_keys=ON`` keeps foreign-key enforcement, which SQLite
          otherwise disables per connection.
        - ``journal_mode=WAL`` lets readers and a writer coexist, reducing
          "database is locked" errors for this single-instance deployment.
          WAL mode is a persistent property of the database file.
        - ``busy_timeout=5000`` waits up to five seconds for a lock instead of
          failing immediately. This is connection-level configuration and does
          not change the schema.
        """
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA busy_timeout=5000")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()


SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)


def get_db() -> Generator[Session, None, None]:
    """Provide a database session per request and always close it afterwards."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
