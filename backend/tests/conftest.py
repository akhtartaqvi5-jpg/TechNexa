"""Shared pytest fixtures.

Tests run against an isolated temporary SQLite database so the development
database in backend/data/ is never touched.
"""

import os
import shutil
import tempfile
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

TEST_DATA_DIR = Path(tempfile.mkdtemp(prefix="technexa-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(TEST_DATA_DIR / 'test.db').as_posix()}"
os.environ["UPLOADS_DIR"] = str(TEST_DATA_DIR / "uploads")

# Imported after DATABASE_URL is set so the engine uses the temporary database.
from app.database.connection import engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client() -> Generator[TestClient, None, None]:
    """Start the app with its lifespan events and provide a test client."""
    with TestClient(app) as test_client:
        yield test_client

    engine.dispose()
    shutil.rmtree(TEST_DATA_DIR, ignore_errors=True)
