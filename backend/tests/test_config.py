"""CORS configuration parsing and middleware tests."""

import pytest

from app.core import config


def test_cors_defaults_to_local_origins_in_development(monkeypatch):
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    monkeypatch.setattr(config, "APP_ENV", "development")

    assert config._load_cors_origins() == config.DEFAULT_CORS_ORIGINS


def test_cors_parses_comma_separated_origins(monkeypatch):
    monkeypatch.setenv(
        "CORS_ORIGINS",
        " https://app.example.edu , http://localhost:5173/ ",
    )
    monkeypatch.setattr(config, "APP_ENV", "development")

    assert config._load_cors_origins() == (
        "https://app.example.edu",
        "http://localhost:5173",
    )


def test_cors_deduplicates_origins(monkeypatch):
    monkeypatch.setenv(
        "CORS_ORIGINS",
        "https://app.example.edu,https://app.example.edu",
    )

    assert config._load_cors_origins() == ("https://app.example.edu",)


def test_cors_requires_explicit_origins_in_production(monkeypatch):
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    monkeypatch.setattr(config, "APP_ENV", "production")

    with pytest.raises(RuntimeError, match="CORS_ORIGINS must be set"):
        config._load_cors_origins()


def test_cors_accepts_explicit_origins_in_production(monkeypatch):
    monkeypatch.setenv("CORS_ORIGINS", "https://app.example.edu")
    monkeypatch.setattr(config, "APP_ENV", "production")

    assert config._load_cors_origins() == ("https://app.example.edu",)


@pytest.mark.parametrize(
    "value",
    [
        "*",
        "https://*.example.edu",
        "ftp://example.edu",
        "example.edu",
        "https://example.edu/path",
        "https://example.edu?query=1",
        "https://example.edu#fragment",
        "https://user:password@example.edu",
        "https://example.edu,",
        "https://local host",
        "https://example.edu:not-a-port",
    ],
)
def test_cors_rejects_malformed_origins(monkeypatch, value):
    monkeypatch.setenv("CORS_ORIGINS", value)

    with pytest.raises(RuntimeError):
        config._load_cors_origins()


def test_cors_middleware_allows_configured_origin(client):
    response = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert (
        response.headers.get("access-control-allow-origin")
        == "http://localhost:5173"
    )


def test_cors_middleware_rejects_unknown_origin(client):
    response = client.options(
        "/api/health",
        headers={
            "Origin": "https://untrusted.example",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers
