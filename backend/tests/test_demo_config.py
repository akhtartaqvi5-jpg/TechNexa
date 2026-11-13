"""Demo-mode configuration and public feature-flag tests."""

from dataclasses import replace
from pathlib import Path

import pytest

from app.core import demo
from app.core.config import (
    BACKEND_DIR,
    DEFAULT_DATABASE_URL,
    DEFAULT_UPLOADS_DIR,
    Settings,
    settings,
)


def demo_settings() -> Settings:
    """Build demo settings against the isolated test database and uploads."""
    return replace(settings, demo_mode=True)


def test_demo_mode_forces_processing_off() -> None:
    configured = replace(settings, demo_mode=True, processing_enabled=True)

    assert configured.demo_mode is True
    assert configured.processing_enabled is False


def test_demo_mode_requires_an_explicit_database_url(monkeypatch) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)

    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        Settings(
            demo_mode=True,
            database_url=DEFAULT_DATABASE_URL,
            uploads_dir=settings.uploads_dir,
        )


def test_demo_mode_requires_an_explicit_uploads_dir(monkeypatch) -> None:
    monkeypatch.delenv("UPLOADS_DIR", raising=False)

    with pytest.raises(RuntimeError, match="UPLOADS_DIR"):
        Settings(
            demo_mode=True,
            database_url=settings.database_url,
            uploads_dir=DEFAULT_UPLOADS_DIR,
        )


def test_demo_features_are_disabled_outside_demo_mode() -> None:
    assert demo.demo_features() == {
        "demo_mode": False,
        "uploads_enabled": True,
        "accounts_enabled": True,
        "processing_enabled": settings.processing_enabled,
        "guest_downloads_enabled": False,
    }


def test_demo_features_describe_the_read_only_demo(monkeypatch) -> None:
    monkeypatch.setattr(demo, "settings", demo_settings())

    assert demo.demo_features() == {
        "demo_mode": True,
        "uploads_enabled": False,
        "accounts_enabled": False,
        "processing_enabled": False,
        "guest_downloads_enabled": True,
    }


def test_demo_unavailable_message_is_stable() -> None:
    message = demo.demo_unavailable_message("Uploads")

    assert message.startswith("Uploads is unavailable")
    assert "read-only sample site" in message


def test_demo_mode_rejects_a_non_sqlite_database(tmp_path: Path) -> None:
    with pytest.raises(RuntimeError, match="SQLite"):
        Settings(
            demo_mode=True,
            database_url="postgresql://user:secret@localhost/technexa",
            uploads_dir=tmp_path / "uploads",
        )


def test_demo_mode_rejects_a_database_outside_disposable_storage(
    tmp_path: Path,
) -> None:
    outside = BACKEND_DIR / "data" / "demo-outside.db"

    with pytest.raises(RuntimeError, match="disposable demo storage root"):
        Settings(
            demo_mode=True,
            database_url=f"sqlite:///{outside.as_posix()}",
            uploads_dir=tmp_path / "uploads",
        )


def test_demo_mode_rejects_uploads_outside_disposable_storage(
    tmp_path: Path,
) -> None:
    outside = BACKEND_DIR / "uploads-outside-demo"

    with pytest.raises(RuntimeError, match="UPLOADS_DIR"):
        Settings(
            demo_mode=True,
            database_url=f"sqlite:///{(tmp_path / 'demo.db').as_posix()}",
            uploads_dir=outside,
        )


def test_demo_mode_accepts_disposable_storage(tmp_path: Path) -> None:
    configured = Settings(
        demo_mode=True,
        database_url=f"sqlite:///{(tmp_path / 'demo.db').as_posix()}",
        uploads_dir=tmp_path / "uploads",
    )

    assert configured.demo_mode is True
    assert configured.processing_enabled is False


def test_demo_mode_rejects_the_development_database(
    monkeypatch, tmp_path: Path
) -> None:
    monkeypatch.setenv("DATABASE_URL", DEFAULT_DATABASE_URL)

    with pytest.raises(RuntimeError, match="DATABASE_URL"):
        Settings(
            demo_mode=True,
            database_url=DEFAULT_DATABASE_URL,
            uploads_dir=tmp_path / "uploads",
        )


def test_demo_mode_rejects_the_development_uploads_dir(
    monkeypatch, tmp_path: Path
) -> None:
    monkeypatch.setenv("UPLOADS_DIR", str(DEFAULT_UPLOADS_DIR))

    with pytest.raises(RuntimeError, match="UPLOADS_DIR"):
        Settings(
            demo_mode=True,
            database_url=f"sqlite:///{(tmp_path / 'demo.db').as_posix()}",
            uploads_dir=DEFAULT_UPLOADS_DIR,
        )


def test_normal_mode_still_accepts_development_paths() -> None:
    configured = Settings(
        demo_mode=False,
        database_url=DEFAULT_DATABASE_URL,
        uploads_dir=DEFAULT_UPLOADS_DIR,
    )

    assert configured.demo_mode is False
    assert configured.database_url == DEFAULT_DATABASE_URL
    assert configured.uploads_dir == DEFAULT_UPLOADS_DIR
