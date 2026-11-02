"""Idempotent, additive SQLite schema upgrades.

``Base.metadata.create_all`` creates missing tables but does not add columns to
tables that already exist. Phase 4A adds two optional columns, so this module
applies safe ``ALTER TABLE ... ADD COLUMN`` statements on startup. Existing
rows, tables, and indexes are never dropped or recreated.
"""

from sqlalchemy import inspect, text

from app.core.config import settings
from app.database.connection import engine

_COLUMNS: dict[str, dict[str, str]] = {
    "branches": {
        "created_at": "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP",
    },
    "documents": {
        "exam_year": "INTEGER",
    },
}

_INDEXES: dict[str, str] = {
    "ix_documents_exam_year": (
        "CREATE INDEX IF NOT EXISTS ix_documents_exam_year "
        "ON documents (exam_year)"
    ),
}


def apply_schema_updates() -> None:
    """Add Phase 4A columns to an existing SQLite database when missing."""
    if not settings.database_url.startswith("sqlite"):
        return

    inspector = inspect(engine)
    tables = set(inspector.get_table_names())

    with engine.begin() as connection:
        for table, columns in _COLUMNS.items():
            if table not in tables:
                continue

            existing_columns = {
                column["name"] for column in inspector.get_columns(table)
            }

            for column_name, column_type in columns.items():
                if column_name not in existing_columns:
                    connection.execute(
                        text(
                            f'ALTER TABLE "{table}" '
                            f'ADD COLUMN "{column_name}" {column_type}'
                        )
                    )

        for statement in _INDEXES.values():
            connection.execute(text(statement))
