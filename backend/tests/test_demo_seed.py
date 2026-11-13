"""Safety and idempotency tests for the image-baked demo seed."""

from dataclasses import replace
from pathlib import Path

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.core.security import hash_password
from app.database.base import Base
from app.models import Branch, Document, Subject, User
from app.services import demo_seed, document_storage


@pytest.fixture
def isolated_demo(monkeypatch, tmp_path: Path):
    """Point the seeder at a disposable database, uploads tree, and session."""
    database_path = tmp_path / "demo.db"
    database_url = f"sqlite:///{database_path.as_posix()}"
    uploads_dir = tmp_path / "uploads"

    engine = create_engine(
        database_url,
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )

    demo_config = replace(
        settings,
        demo_mode=True,
        database_url=database_url,
        uploads_dir=uploads_dir,
    )

    monkeypatch.setattr(demo_seed, "settings", demo_config)
    monkeypatch.setattr(demo_seed, "SessionLocal", session_factory)
    monkeypatch.setattr(document_storage, "settings", demo_config)

    yield demo_config, session_factory

    engine.dispose()


def test_seed_creates_the_expected_bundle(isolated_demo) -> None:
    demo_config, session_factory = isolated_demo
    demo_seed.prepare_demo_runtime()

    result = demo_seed.seed_demo_data(bundle_dir=settings.demo_data_dir)

    assert result.branches_created == ["CSE", "ECE", "ME"]
    assert len(result.subjects_created) == 6
    assert len(result.documents_created) == 8

    with session_factory() as db:
        assert db.scalar(select(func.count(Branch.id))) == 3
        assert db.scalar(select(func.count(Subject.id))) == 6

        documents = db.scalars(select(Document)).all()
        assert len(documents) == 8
        assert all(document.is_demo for document in documents)
        assert all(document.status == "approved" for document in documents)
        assert all(document.visibility == "shared" for document in documents)

        for document in documents:
            assert (demo_config.uploads_dir / document.file_path).is_file()


def test_seed_is_idempotent(isolated_demo) -> None:
    _demo_config, session_factory = isolated_demo
    demo_seed.prepare_demo_runtime()

    demo_seed.seed_demo_data(bundle_dir=settings.demo_data_dir)
    second = demo_seed.seed_demo_data(bundle_dir=settings.demo_data_dir)

    assert second.documents_created == []
    assert len(second.documents_skipped) == 8

    with session_factory() as db:
        assert db.scalar(select(func.count(Document.id))) == 8


def test_seed_refuses_a_database_with_real_documents(isolated_demo) -> None:
    _demo_config, session_factory = isolated_demo

    with session_factory() as db:
        owner = User(
            name="Real Owner",
            email="real-owner@example.com",
            password_hash=hash_password("Password123"),
            role="student",
        )
        db.add(owner)
        db.flush()
        db.add(
            Document(
                title="A real document",
                document_type="pyq",
                visibility="shared",
                status="approved",
                is_demo=False,
                file_path="shared/real-document.pdf",
                owner_id=owner.id,
            )
        )
        db.commit()

    with pytest.raises(demo_seed.DemoSeedError, match="non-demo"):
        demo_seed.seed_demo_data(bundle_dir=settings.demo_data_dir)


def test_seed_fails_safely_when_the_bundle_is_missing(
    isolated_demo, tmp_path: Path
) -> None:
    demo_seed.prepare_demo_runtime()

    with pytest.raises(demo_seed.DemoSeedError, match="catalogue"):
        demo_seed.seed_demo_data(bundle_dir=tmp_path / "missing-bundle")


def test_seed_requires_demo_mode(monkeypatch) -> None:
    monkeypatch.setattr(
        demo_seed,
        "settings",
        replace(settings, demo_mode=False),
    )

    with pytest.raises(demo_seed.DemoSeedError, match="DEMO_MODE=true"):
        demo_seed.seed_demo_data()


def test_prepare_runtime_requires_demo_mode(monkeypatch) -> None:
    monkeypatch.setattr(
        demo_seed,
        "settings",
        replace(settings, demo_mode=False),
    )

    with pytest.raises(RuntimeError, match="DEMO_MODE=true"):
        demo_seed.prepare_demo_runtime()
