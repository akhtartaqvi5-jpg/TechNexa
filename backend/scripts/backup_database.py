"""Create a consistent SQLite backup and optionally copy uploaded files.

Usage (from backend/ with the virtual environment active):

    python -m scripts.backup_database
    python -m scripts.backup_database --include-uploads
    python -m scripts.backup_database --output-dir /var/data/backups

The database copy uses SQLite's online backup API, so it is consistent even
while the application is running. The source database and upload directory are
never modified, overwritten, or deleted.

A backup on the same Render disk is not a disaster-recovery backup. Copy the
resulting directory off Render (or rely on Render disk snapshots) as well.
"""

from __future__ import annotations

import argparse
import shutil
import sqlite3
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError

from app.core.config import settings


class BackupError(RuntimeError):
    """Raised when a backup cannot be created or verified safely."""


@dataclass(frozen=True)
class BackupResult:
    """Paths produced by a successful backup."""

    directory: Path
    database: Path
    uploads: Path | None


def sqlite_path_from_url(database_url: str) -> Path:
    """Return the on-disk path for a SQLite database URL."""
    url = make_url(database_url)
    if url.get_backend_name() != "sqlite":
        raise BackupError("Only SQLite databases are supported by this script.")

    database = url.database
    if not database or database == ":memory:":
        raise BackupError(
            "The configured database is not a file-backed SQLite database."
        )

    return Path(database).expanduser().resolve()


def backup_database(source: Path, destination: Path) -> Path:
    """Copy a SQLite database with the backup API and verify the copy.

    ``destination`` must not already exist and must not be the live database.
    The destination is removed if the copy or integrity check fails.
    """
    source = source.expanduser().resolve()
    destination = destination.expanduser().resolve()

    if not source.is_file():
        raise BackupError(f"Source database does not exist: {source}")
    if source == destination:
        raise BackupError("Refusing to overwrite the live database.")
    if destination.exists():
        raise BackupError(f"Backup destination already exists: {destination}")

    destination.parent.mkdir(parents=True, exist_ok=True)

    try:
        source_connection = sqlite3.connect(source)
        destination_connection = sqlite3.connect(destination)
        try:
            source_connection.backup(destination_connection)
        finally:
            destination_connection.close()
            source_connection.close()

        verification = sqlite3.connect(destination)
        try:
            result = verification.execute("PRAGMA integrity_check").fetchone()
        finally:
            verification.close()
    except sqlite3.Error as exc:
        destination.unlink(missing_ok=True)
        raise BackupError(f"SQLite backup failed: {exc}") from exc

    if not result or result[0] != "ok":
        destination.unlink(missing_ok=True)
        raise BackupError(f"Backup verification failed: {result!r}")

    return destination


def backup_uploads(source: Path, destination: Path) -> Path:
    """Copy the upload tree without modifying or deleting the source files."""
    source = source.expanduser().resolve()
    destination = destination.expanduser().resolve()

    if not source.is_dir():
        raise BackupError(f"Uploads directory does not exist: {source}")
    if destination.exists():
        raise BackupError(f"Upload backup destination already exists: {destination}")
    if destination.is_relative_to(source):
        raise BackupError("Refusing to copy the uploads directory into itself.")

    try:
        shutil.copytree(source, destination)
    except OSError as exc:
        raise BackupError(f"Uploads backup failed: {exc}") from exc

    return destination


def _default_output_dir() -> Path:
    """Keep backups beside uploads, which is the Render persistent disk."""
    return (settings.uploads_dir.parent / "backups").resolve()


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Create a consistent SQLite backup and optionally copy uploads. "
            "The live database and uploads are never modified."
        )
    )
    parser.add_argument(
        "--database",
        type=Path,
        default=None,
        help="SQLite database file. Defaults to DATABASE_URL.",
    )
    parser.add_argument(
        "--uploads",
        type=Path,
        default=None,
        help="Upload directory to copy. Defaults to UPLOADS_DIR.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=None,
        help=(
            "Parent directory for the timestamped backup. Defaults to a "
            "'backups' directory beside the upload directory."
        ),
    )
    parser.add_argument(
        "--include-uploads",
        action="store_true",
        help="Also copy the upload directory into the backup.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Run the backup command and return a process exit code."""
    args = _build_parser().parse_args(argv)

    try:
        database = (
            args.database
            if args.database is not None
            else sqlite_path_from_url(settings.database_url)
        )
        uploads = (
            args.uploads if args.uploads is not None else settings.uploads_dir
        )
    except BackupError as exc:
        print(f"Backup failed: {exc}", file=sys.stderr)
        return 1
    except ArgumentError:
        print(
            "Backup failed: DATABASE_URL is not a valid SQLAlchemy URL.",
            file=sys.stderr,
        )
        return 1

    output_root = (
        args.output_dir.expanduser().resolve()
        if args.output_dir is not None
        else _default_output_dir()
    )
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_dir = output_root / f"technexa-{timestamp}"

    if backup_dir.exists():
        print(
            f"Backup failed: destination already exists: {backup_dir}",
            file=sys.stderr,
        )
        return 1

    try:
        backup_dir.mkdir(parents=True, exist_ok=False)
        database_copy = backup_database(database, backup_dir / "technexa.db")
        uploads_copy = (
            backup_uploads(uploads, backup_dir / "uploads")
            if args.include_uploads
            else None
        )
    except (BackupError, OSError) as exc:
        # Only the newly created backup directory is removed. The source
        # database and uploads are never touched.
        shutil.rmtree(backup_dir, ignore_errors=True)
        print(f"Backup failed: {exc}", file=sys.stderr)
        return 1

    result = BackupResult(
        directory=backup_dir,
        database=database_copy,
        uploads=uploads_copy,
    )
    print(f"Database backup: {result.database}")
    if result.uploads is not None:
        print(f"Uploads backup: {result.uploads}")
    print(
        "Restore by stopping the service, copying the backup database and "
        "uploads back to the data directory together, and restarting."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
