"""Demo-mode route enforcement and guest-download rule tests."""

import hashlib
from dataclasses import replace
from uuid import uuid4

import pytest

from app.api.routes import documents as documents_routes
from app.core import demo
from app.core.config import settings
from app.core.security import hash_password
from app.database.base import utc_now
from app.database.connection import SessionLocal
from app.models import Document, User
from app.services.document_storage import store_upload

SAMPLE_PDF = (
    b"%PDF-1.4\n"
    b"1 0 obj\n<< /Type /Catalog >>\nendobj\n"
    b"trailer\n<< /Root 1 0 R >>\n"
    b"%%EOF\n"
)


def demo_config():
    return replace(settings, demo_mode=True)


def create_document(
    *,
    is_demo: bool = True,
    visibility: str = "shared",
    status: str = "approved",
) -> tuple[int, int, str]:
    relative_path = f"shared/demo-route-{uuid4().hex}.pdf"
    store_upload(relative_path, SAMPLE_PDF)

    with SessionLocal() as db:
        owner = User(
            name="Demo Route Owner",
            email=f"demo-route-{uuid4().hex}@example.com",
            password_hash=hash_password("Password123"),
            role="student",
        )
        db.add(owner)
        db.flush()

        document = Document(
            title=f"Demo route document {uuid4().hex[:8]}",
            document_type="pyq",
            visibility=visibility,
            status=status,
            is_demo=is_demo,
            file_path=relative_path,
            original_filename="sample.pdf",
            mime_type="application/pdf",
            file_size=len(SAMPLE_PDF),
            sha256_hash=hashlib.sha256(SAMPLE_PDF).hexdigest(),
            owner_id=owner.id,
            approved_at=utc_now() if status == "approved" else None,
        )
        db.add(document)
        db.commit()
        db.refresh(document)

        return document.id, owner.id, relative_path


@pytest.fixture
def demo_document_factory():
    created: list[tuple[int, int, str]] = []

    def factory(**kwargs) -> int:
        item = create_document(**kwargs)
        created.append(item)
        return item[0]

    yield factory

    with SessionLocal() as db:
        for document_id, owner_id, _relative_path in created:
            document = db.get(Document, document_id)
            if document is not None:
                db.delete(document)
                db.commit()

            owner = db.get(User, owner_id)
            if owner is not None:
                db.delete(owner)
                db.commit()

    for _document_id, _owner_id, relative_path in created:
        (settings.uploads_dir / relative_path).unlink(missing_ok=True)


def test_runtime_config_reports_normal_mode(client) -> None:
    response = client.get("/api/config")

    assert response.status_code == 200
    assert response.json() == {
        "demo_mode": False,
        "uploads_enabled": True,
        "accounts_enabled": True,
        "processing_enabled": settings.processing_enabled,
        "guest_downloads_enabled": False,
    }


def test_runtime_config_reports_demo_mode(client, monkeypatch) -> None:
    monkeypatch.setattr(demo, "settings", demo_config())

    response = client.get("/api/config")

    assert response.status_code == 200
    assert response.json() == {
        "demo_mode": True,
        "uploads_enabled": False,
        "accounts_enabled": False,
        "processing_enabled": False,
        "guest_downloads_enabled": True,
    }


@pytest.mark.parametrize(
    ("method", "path", "payload"),
    [
        (
            "post",
            "/api/auth/register",
            {
                "name": "Demo User",
                "email": "demo-register@example.com",
                "password": "Password123",
            },
        ),
        (
            "post",
            "/api/auth/login",
            {"email": "demo-register@example.com", "password": "Password123"},
        ),
        ("post", "/api/documents/upload", None),
        ("get", "/api/documents/my-uploads", None),
        ("get", "/api/documents/my-library", None),
        ("get", "/api/admin/status", None),
        ("get", "/api/admin/documents/pending", None),
        ("post", "/api/admin/branches", {}),
        ("get", "/api/documents/999999/processing-status", None),
        ("post", "/api/documents/999999/reprocess", None),
        ("get", "/api/documents/999999/pages", None),
        ("get", "/api/documents/999999/details", None),
        ("delete", "/api/documents/999999", None),
    ],
)
def test_demo_mode_blocks_account_upload_and_admin_routes(
    client, monkeypatch, method: str, path: str, payload
) -> None:
    monkeypatch.setattr(demo, "settings", demo_config())

    response = client.request(method, path, json=payload)

    assert response.status_code == 503
    assert "unavailable in the TechNexa demonstration" in response.json()["detail"]


def test_guest_can_download_only_approved_demo_documents(
    client, monkeypatch, demo_document_factory
) -> None:
    configured = demo_config()
    monkeypatch.setattr(demo, "settings", configured)
    monkeypatch.setattr(documents_routes, "settings", configured)

    demo_document = demo_document_factory(is_demo=True)
    real_document = demo_document_factory(is_demo=False)
    private_demo = demo_document_factory(is_demo=True, visibility="private")
    pending_demo = demo_document_factory(is_demo=True, status="pending")

    response = client.get(f"/api/documents/{demo_document}/download")

    assert response.status_code == 200
    assert response.content.startswith(b"%PDF-")
    assert "attachment" in response.headers["content-disposition"]

    assert (
        client.get(f"/api/documents/{real_document}/download").status_code == 404
    )
    assert (
        client.get(f"/api/documents/{private_demo}/download").status_code == 404
    )
    assert (
        client.get(f"/api/documents/{pending_demo}/download").status_code == 404
    )

    detail = client.get(f"/api/documents/{demo_document}")
    assert detail.status_code == 200
    assert detail.json()["is_demo"] is True


def test_guest_download_still_requires_auth_outside_demo(
    client, demo_document_factory
) -> None:
    document_id = demo_document_factory(is_demo=True)

    response = client.get(f"/api/documents/{document_id}/download")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


def test_guest_preview_is_limited_to_demo_documents_in_demo_mode(
    client, monkeypatch, demo_document_factory
) -> None:
    configured = demo_config()
    monkeypatch.setattr(documents_routes, "settings", configured)

    demo_document = demo_document_factory(is_demo=True)
    real_document = demo_document_factory(is_demo=False)
    private_demo = demo_document_factory(is_demo=True, visibility="private")
    pending_demo = demo_document_factory(is_demo=True, status="pending")

    response = client.get(f"/api/documents/{demo_document}/view")

    assert response.status_code == 200
    assert response.content.startswith(b"%PDF-")
    assert "inline" in response.headers["content-disposition"]

    assert client.get(f"/api/documents/{real_document}/view").status_code == 404
    assert client.get(f"/api/documents/{private_demo}/view").status_code == 404
    assert client.get(f"/api/documents/{pending_demo}/view").status_code == 404


def test_guest_preview_remains_public_outside_demo_mode(
    client, demo_document_factory
) -> None:
    public_document = demo_document_factory(is_demo=False)

    response = client.get(f"/api/documents/{public_document}/view")

    assert response.status_code == 200
    assert response.content.startswith(b"%PDF-")
    assert "inline" in response.headers["content-disposition"]
