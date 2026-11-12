"""Backup and restore-safety tests for scripts.backup_database."""

import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from scripts.backup_database import (
    BackupError,
    backup_database,
    backup_uploads,
    main,
    sqlite_path_from_url,
)


def _make_database(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as connection:
        connection.execute(
            "CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT NOT NULL)"
        )
        connection.executemany(
            "INSERT INTO items (name) VALUES (?)",
            [("alpha",), ("beta",)],
        )
        connection.commit()


def test_backup_database_copies_rows_and_verifies_integrity(tmp_path):
    source = tmp_path / "live.db"
    _make_database(source)
    destination = tmp_path / "backup" / "technexa.db"

    result = backup_database(source, destination)

    assert result == destination.resolve()

    with closing(sqlite3.connect(destination)) as connection:
        rows = connection.execute("SELECT name FROM items ORDER BY id").fetchall()
        integrity = connection.execute("PRAGMA integrity_check").fetchone()

    assert rows == [("alpha",), ("beta",)]
    assert integrity == ("ok",)

    # The live database is still present and unchanged.
    with closing(sqlite3.connect(source)) as connection:
        assert connection.execute("SELECT COUNT(*) FROM items").fetchone() == (2,)


def test_backup_database_refuses_to_overwrite_the_live_database(tmp_path):
    source = tmp_path / "live.db"
    _make_database(source)

    with pytest.raises(BackupError, match="Refusing to overwrite"):
        backup_database(source, source)


def test_backup_database_refuses_an_existing_destination(tmp_path):
    source = tmp_path / "live.db"
    _make_database(source)
    destination = tmp_path / "existing.db"
    destination.write_text("do not replace", encoding="utf-8")

    with pytest.raises(BackupError, match="already exists"):
        backup_database(source, destination)

    assert destination.read_text(encoding="utf-8") == "do not replace"


def test_backup_uploads_copies_files_without_touching_the_source(tmp_path):
    source = tmp_path / "uploads"
    (source / "shared").mkdir(parents=True)
    (source / "shared" / "file.pdf").write_bytes(b"%PDF-1.4 test")
    destination = tmp_path / "backup-uploads"

    result = backup_uploads(source, destination)

    assert result == destination.resolve()
    assert (destination / "shared" / "file.pdf").read_bytes() == b"%PDF-1.4 test"
    assert (source / "shared" / "file.pdf").is_file()


def test_backup_uploads_refuses_to_copy_into_itself(tmp_path):
    source = tmp_path / "uploads"
    source.mkdir()

    with pytest.raises(BackupError, match="into itself"):
        backup_uploads(source, source / "nested")


def test_sqlite_path_from_url_rejects_non_sqlite_databases():
    with pytest.raises(BackupError, match="Only SQLite"):
        sqlite_path_from_url("postgresql://user:password@example.test/technexa")


def test_main_creates_a_database_and_uploads_backup(tmp_path):
    source = tmp_path / "live.db"
    _make_database(source)
    uploads = tmp_path / "uploads"
    (uploads / "private").mkdir(parents=True)
    (uploads / "private" / "notes.png").write_bytes(b"\x89PNG test")
    output = tmp_path / "backups"

    exit_code = main(
        [
            "--database",
            str(source),
            "--uploads",
            str(uploads),
            "--output-dir",
            str(output),
            "--include-uploads",
        ]
    )

    assert exit_code == 0

    backup_dirs = list(output.iterdir())
    assert len(backup_dirs) == 1
    assert (backup_dirs[0] / "technexa.db").is_file()
    assert (backup_dirs[0] / "uploads" / "private" / "notes.png").is_file()

    with closing(sqlite3.connect(backup_dirs[0] / "technexa.db")) as connection:
        assert connection.execute("SELECT COUNT(*) FROM items").fetchone() == (2,)

    # The source database and uploads remain in place.
    assert source.is_file()
    assert (uploads / "private" / "notes.png").is_file()
