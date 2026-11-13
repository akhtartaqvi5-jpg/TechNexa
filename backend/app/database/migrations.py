"""Idempotent, additive SQLite schema upgrades.

``Base.metadata.create_all`` creates missing tables but does not add columns to
tables that already exist. Phase 4A added two optional columns, Phase 4B–4C
added document file/moderation metadata, and Phase 5A adds processing metadata,
so this module applies safe ``ALTER TABLE ... ADD COLUMN`` statements on
startup. Existing rows, tables, and indexes are never dropped or recreated.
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
        "original_filename": "VARCHAR(255)",
        "mime_type": "VARCHAR(100)",
        "file_size": "INTEGER",
        "sha256_hash": "VARCHAR(64)",
        "description": "TEXT",
        "unit": "VARCHAR(50)",
        "approved_by_id": (
            "INTEGER REFERENCES users(id) ON DELETE SET NULL"
        ),
        "approved_at": "DATETIME",
        "moderation_reason": "TEXT",
        "processing_status": "VARCHAR(20) NOT NULL DEFAULT 'pending'",
        "processing_error": "TEXT",
        "processed_at": "DATETIME",
        "page_count": "INTEGER",
        "is_demo": "BOOLEAN NOT NULL DEFAULT 0",
    },
}

_INDEXES: dict[str, str] = {
    "ix_documents_exam_year": (
        "CREATE INDEX IF NOT EXISTS ix_documents_exam_year "
        "ON documents (exam_year)"
    ),
    "ix_documents_sha256_hash": (
        "CREATE INDEX IF NOT EXISTS ix_documents_sha256_hash "
        "ON documents (sha256_hash)"
    ),
    "ix_documents_approved_by_id": (
        "CREATE INDEX IF NOT EXISTS ix_documents_approved_by_id "
        "ON documents (approved_by_id)"
    ),
    "ix_documents_processing_status": (
        "CREATE INDEX IF NOT EXISTS ix_documents_processing_status "
        "ON documents (processing_status)"
    ),
    "ix_documents_is_demo": (
        "CREATE INDEX IF NOT EXISTS ix_documents_is_demo "
        "ON documents (is_demo)"
    ),
}


def apply_schema_updates() -> None:
    """Add Phase 4A–5A columns to an existing SQLite database when missing."""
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
