"""Production documentation exposure and baseline security headers."""

from fastapi import FastAPI

from app.main import _documentation_urls, _security_headers


def test_documentation_is_available_outside_production():
    assert _documentation_urls("development") == {
        "docs_url": "/docs",
        "redoc_url": "/redoc",
        "openapi_url": "/openapi.json",
    }


def test_documentation_is_disabled_in_production():
    assert _documentation_urls("production") == {
        "docs_url": None,
        "redoc_url": None,
        "openapi_url": None,
    }


def test_fastapi_accepts_production_documentation_urls():
    production_app = FastAPI(**_documentation_urls("production"))

    assert production_app.docs_url is None
    assert production_app.redoc_url is None
    assert production_app.openapi_url is None


def test_security_headers_are_safe_in_development():
    headers = _security_headers("development")

    assert headers["X-Content-Type-Options"] == "nosniff"
    assert headers["X-Frame-Options"] == "DENY"
    assert headers["Referrer-Policy"] == "no-referrer"
    assert "camera=()" in headers["Permissions-Policy"]
    assert "Strict-Transport-Security" not in headers


def test_security_headers_include_hsts_in_production():
    headers = _security_headers("production")

    assert (
        headers["Strict-Transport-Security"]
        == "max-age=31536000; includeSubDomains"
    )


def test_health_response_includes_security_headers(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert "camera=()" in response.headers["permissions-policy"]


def test_openapi_is_available_in_development(client):
    assert client.get("/openapi.json").status_code == 200
    assert client.get("/docs").status_code == 200
