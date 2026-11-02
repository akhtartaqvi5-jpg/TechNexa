"""Tests for the Phase 2 health endpoints and database setup."""

from sqlalchemy import inspect, text

from app.core.config import settings
from app.database.connection import engine

EXPECTED_TABLES = {
    "users",
    "branches",
    "semesters",
    "subjects",
    "documents",
    "document_chunks",
}


def test_health_endpoint(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "TechNexa API"
    assert body["version"] == settings.app_version
    assert body["message"] == "TechNexa backend is running."


def test_database_health_endpoint(client):
    response = client.get("/api/health/database")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_database_tables_are_created(client):
    tables = set(inspect(engine).get_table_names())

    assert EXPECTED_TABLES <= tables


def test_sqlite_foreign_keys_are_enabled(client):
    with engine.connect() as connection:
        assert connection.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_cors_allows_the_local_frontend(client):
    response = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
