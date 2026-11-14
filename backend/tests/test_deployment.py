"""Hosted-deployment tests: Postgres URLs, database storage, provisioning."""

from dataclasses import replace
from pathlib import Path

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

from app.core import config
from app.core.config import settings
from app.database.base import Base
from app.database.connection import SessionLocal, engine
from app.models import Branch, DocumentFile, Semester, Subject, User
from app.services import document_storage, provisioning

SAMPLE_PDF = (
    b"%PDF-1.4\n"
    b"1 0 obj\n<< /Type /Catalog >>\nendobj\n"
    b"trailer\n<< /Root 1 0 R >>\n"
    b"%%EOF\n"
)


# --------------------------------------------------------------------------
# Configuration
# --------------------------------------------------------------------------


def test_database_url_normalisation(monkeypatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgres://u:p@host:5432/db")
    assert (
        config._load_database_url() == "postgresql+psycopg://u:p@host:5432/db"
    )

    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@host/db")
    assert config._load_database_url() == "postgresql+psycopg://u:p@host/db"

    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://u:p@host/db")
    assert config._load_database_url() == "postgresql+psycopg://u:p@host/db"

    monkeypatch.delenv("DATABASE_URL")
    assert config._load_database_url() == config.DEFAULT_DATABASE_URL


def test_storage_backend_rejects_unknown_value(monkeypatch) -> None:
    monkeypatch.setenv("STORAGE_BACKEND", "s3")

    with pytest.raises(RuntimeError):
        config._load_storage_backend()


def test_demo_mode_rejects_database_storage() -> None:
    with pytest.raises(RuntimeError, match="STORAGE_BACKEND"):
        replace(settings, demo_mode=True, storage_backend="database")


def test_admin_credentials_must_be_paired() -> None:
    with pytest.raises(RuntimeError, match="ADMIN_EMAIL and ADMIN_PASSWORD"):
        replace(settings, admin_email="admin@example.com", admin_password=None)


# --------------------------------------------------------------------------
# Database storage backend
# --------------------------------------------------------------------------


@pytest.fixture
def database_backend(monkeypatch):
    """Point the storage module at the shared test database."""
    Base.metadata.create_all(bind=engine)

    patched = replace(settings, storage_backend="database")
    monkeypatch.setattr(document_storage, "settings", patched)
    yield patched


def test_database_storage_round_trip(database_backend) -> None:
    key = document_storage.build_storage_path("private", ".pdf")

    assert document_storage.store_upload(key, SAMPLE_PDF) == key
    assert document_storage.read_stored_file(key) == SAMPLE_PDF

    with document_storage.stored_file_path(key) as path:
        assert path.read_bytes() == SAMPLE_PDF

    # The materialised temporary file is removed when the block exits.
    assert not path.exists()

    with SessionLocal() as db:
        row = db.scalar(
            select(DocumentFile).where(DocumentFile.storage_path == key)
        )
        assert row is not None
        assert row.size == len(SAMPLE_PDF)

    document_storage.delete_stored_file(key)

    with pytest.raises(FileNotFoundError):
        document_storage.read_stored_file(key)


def test_database_storage_refuses_duplicate_keys(database_backend) -> None:
    key = document_storage.build_storage_path("shared", ".pdf")
    document_storage.store_upload(key, SAMPLE_PDF)

    with pytest.raises(FileExistsError):
        document_storage.store_upload(key, SAMPLE_PDF)

    document_storage.delete_stored_file(key)


def test_database_backend_has_no_filesystem_path(database_backend) -> None:
    key = document_storage.build_storage_path("private", ".pdf")
    document_storage.store_upload(key, SAMPLE_PDF)

    with pytest.raises(RuntimeError, match="read_stored_file"):
        document_storage.resolve_stored_file(key)

    document_storage.delete_stored_file(key)


def test_database_storage_rejects_traversal(database_backend) -> None:
    with pytest.raises(FileNotFoundError):
        document_storage.read_stored_file("../etc/passwd")


# --------------------------------------------------------------------------
# Startup provisioning
# --------------------------------------------------------------------------


@pytest.fixture
def isolated_db(tmp_path: Path):
    """A private database so provisioning never touches the shared test DB."""
    engine = create_engine(
        f"sqlite:///{(tmp_path / 'provision.db').as_posix()}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )

    yield factory

    engine.dispose()


def test_provisioning_seeds_catalogue_and_admin(
    monkeypatch, isolated_db
) -> None:
    patched = replace(
        settings,
        seed_catalogue=True,
        seed_catalogue_file=settings.demo_data_dir / "catalogue.json",
        admin_email="bootstrap-admin@example.com",
        admin_password="Password123",
        admin_name="Bootstrap Admin",
    )
    monkeypatch.setattr(provisioning, "settings", patched)

    result = provisioning.provision_runtime(session_factory=isolated_db)

    assert result.branches_created == ["CSE", "ECE", "ME"]
    assert len(result.subjects_created) == 6
    assert result.semesters_created == list(range(1, 9))
    assert result.admin_created == "bootstrap-admin@example.com"

    with isolated_db() as db:
        assert db.scalar(select(func.count(Branch.id))) == 3
        assert db.scalar(select(func.count(Subject.id))) == 6
        assert db.scalar(select(func.count(Semester.id))) == 8

        admin = db.scalar(
            select(User).where(User.email == "bootstrap-admin@example.com")
        )
        assert admin is not None
        assert admin.role == "admin"

    second = provisioning.provision_runtime(session_factory=isolated_db)

    assert second.branches_created == []
    assert second.subjects_created == []
    assert second.semesters_created == []
    assert second.admin_skipped == "bootstrap-admin@example.com"


def test_provisioning_promotes_an_existing_account(monkeypatch, isolated_db) -> None:
    with isolated_db() as db:
        db.add(
            User(
                name="Existing Student",
                email="promote-me@example.com",
                password_hash="not-used",
                role="student",
            )
        )
        db.commit()

    patched = replace(
        settings,
        seed_catalogue=False,
        admin_email="promote-me@example.com",
        admin_password="Password123",
        admin_name="Promoted Admin",
    )
    monkeypatch.setattr(provisioning, "settings", patched)

    result = provisioning.provision_runtime(session_factory=isolated_db)

    assert result.admin_created == "promote-me@example.com"

    with isolated_db() as db:
        promoted = db.scalar(
            select(User).where(User.email == "promote-me@example.com")
        )
        assert promoted is not None
        assert promoted.role == "admin"
