"""Phase 4B–4C upload, moderation, download, and private-library tests."""

from uuid import uuid4

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models import Branch, Document, DocumentModerationLog, Semester, Subject, User

PASSWORD = "TechNexa123"


def unique_email(prefix: str) -> str:
    return f"{prefix}-{uuid4().hex}@example.com"


def unique_code(prefix: str) -> str:
    return f"{prefix}{uuid4().hex[:8].upper()}"


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def pdf_bytes(marker: bytes = b"one") -> bytes:
    return (
        b"%PDF-1.4\n"
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
        b"2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n"
        b"trailer\n<< /Root 1 0 R >>\n"
        b"%%EOF\n" + marker
    )


def png_bytes(marker: bytes = b"one") -> bytes:
    return b"\x89PNG\r\n\x1a\n" + b"\x00" * 16 + marker + b"IEND\xaeB`\x82"


def jpeg_bytes(marker: bytes = b"one") -> bytes:
    return b"\xff\xd8\xff\xe0" + b"\x00" * 16 + marker + b"\xff\xd9"


def make_branch() -> int:
    code = unique_code("B")
    with SessionLocal() as db:
        branch = Branch(name=f"Upload Branch {code}", code=code)
        db.add(branch)
        db.commit()
        db.refresh(branch)
        return branch.id


def make_semester() -> int:
    with SessionLocal() as db:
        semester = db.scalar(select(Semester).order_by(Semester.number))
        if semester is not None:
            return semester.id

        semester = Semester(number=1)
        db.add(semester)
        db.commit()
        db.refresh(semester)
        return semester.id


def make_subject(branch_id: int, semester_id: int) -> int:
    code = unique_code("S")
    with SessionLocal() as db:
        subject = Subject(
            name=f"Upload Subject {code}",
            code=code,
            branch_id=branch_id,
            semester_id=semester_id,
        )
        db.add(subject)
        db.commit()
        db.refresh(subject)
        return subject.id


@pytest.fixture
def academic() -> dict[str, int]:
    branch_id = make_branch()
    semester_id = make_semester()
    subject_id = make_subject(branch_id, semester_id)
    return {
        "branch_id": branch_id,
        "semester_id": semester_id,
        "subject_id": subject_id,
    }


def create_student(client) -> dict[str, object]:
    email = unique_email("student")
    register = client.post(
        "/api/auth/register",
        json={"name": "Upload Student", "email": email, "password": PASSWORD},
    )
    assert register.status_code == 201
    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": PASSWORD},
    )
    assert login.status_code == 200
    body = login.json()
    return {
        "token": body["access_token"],
        "id": body["user"]["id"],
        "email": email,
    }


def create_admin_token(client) -> str:
    email = unique_email("admin")
    with SessionLocal() as db:
        admin = User(
            name="Moderation Admin",
            email=email,
            password_hash=hash_password(PASSWORD),
            role="admin",
        )
        db.add(admin)
        db.commit()

    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": PASSWORD},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


@pytest.fixture
def student(client) -> dict[str, object]:
    return create_student(client)


@pytest.fixture
def other_student(client) -> dict[str, object]:
    return create_student(client)


@pytest.fixture
def admin_token(client) -> str:
    return create_admin_token(client)


def upload(
    client,
    token: str,
    academic: dict[str, int],
    *,
    filename: str = "paper.pdf",
    content: bytes | None = None,
    content_type: str = "application/pdf",
    visibility: str = "shared",
    document_type: str = "pyq",
    title: str = "Uploaded Paper",
    extra: dict[str, str] | None = None,
):
    data = {
        "title": title,
        "branch_id": str(academic["branch_id"]),
        "semester_id": str(academic["semester_id"]),
        "subject_id": str(academic["subject_id"]),
        "document_type": document_type,
        "visibility": visibility,
    }
    if extra:
        data.update(extra)

    return client.post(
        "/api/documents/upload",
        headers=auth_header(token),
        data=data,
        files={
            "file": (
                filename,
                content if content is not None else pdf_bytes(uuid4().bytes),
                content_type,
            )
        },
    )


def approved_shared_document(
    client,
    student,
    admin_token,
    academic,
    **upload_kwargs,
) -> dict:
    created = upload(
        client,
        str(student["token"]),
        academic,
        visibility="shared",
        **upload_kwargs,
    )
    assert created.status_code == 201, created.text
    document_id = created.json()["id"]
    approved = client.post(
        f"/api/admin/documents/{document_id}/approve",
        headers=auth_header(admin_token),
    )
    assert approved.status_code == 200, approved.text
    return approved.json()


def test_valid_shared_pdf_upload_is_pending_and_stored(
    client, student, academic
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        title="Data Structures PYQ 2025",
        extra={"exam_year": "2025", "unit": "Unit 2", "description": "Solved paper"},
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["title"] == "Data Structures PYQ 2025"
    assert body["status"] == "pending"
    assert body["visibility"] == "shared"
    assert body["document_type"] == "pyq"
    assert body["exam_year"] == 2025
    assert body["unit"] == "Unit 2"
    assert body["description"] == "Solved paper"
    assert body["original_filename"] == "paper.pdf"
    assert body["mime_type"] == "application/pdf"
    assert body["file_size"] > 0
    assert body["owner_id"] == student["id"]
    assert "file_path" not in body
    assert "sha256_hash" not in body

    with SessionLocal() as db:
        document = db.get(Document, body["id"])
        assert document is not None
        assert document.file_path.startswith("shared/")
        assert document.file_path.endswith(".pdf")
        assert "paper" not in document.file_path
        assert (settings.uploads_dir / document.file_path).is_file()

    public = client.get(f"/api/documents?subject_id={academic['subject_id']}")
    assert body["id"] not in {item["id"] for item in public.json()["items"]}


def test_valid_private_image_upload_is_approved_and_in_library(
    client, student, academic
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        filename="handwritten.png",
        content=png_bytes(uuid4().bytes),
        content_type="image/png",
        visibility="private",
        document_type="notes",
        title="My Handwritten Notes",
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["status"] == "approved"
    assert body["visibility"] == "private"
    assert body["mime_type"] == "image/png"

    library = client.get(
        "/api/documents/my-library",
        headers=auth_header(str(student["token"])),
    )
    assert library.status_code == 200
    assert body["id"] in {item["id"] for item in library.json()["items"]}

    public = client.get(f"/api/documents?subject_id={academic['subject_id']}")
    assert body["id"] not in {item["id"] for item in public.json()["items"]}


def test_jpeg_upload_is_accepted(client, student, academic):
    response = upload(
        client,
        str(student["token"]),
        academic,
        filename="scan.jpeg",
        content=jpeg_bytes(uuid4().bytes),
        content_type="image/jpeg",
        visibility="private",
        document_type="assignment",
    )

    assert response.status_code == 201, response.text
    assert response.json()["mime_type"] == "image/jpeg"


def test_unsupported_extension_is_rejected(client, student, academic):
    response = upload(
        client,
        str(student["token"]),
        academic,
        filename="malware.exe",
        content=b"MZ\x90\x00",
        content_type="application/octet-stream",
    )

    assert response.status_code == 400
    assert "Unsupported file type" in response.json()["detail"]


def test_mime_extension_mismatch_is_rejected(client, student, academic):
    response = upload(
        client,
        str(student["token"]),
        academic,
        filename="paper.pdf",
        content=pdf_bytes(),
        content_type="text/plain",
    )

    assert response.status_code == 400
    assert "does not match" in response.json()["detail"]


def test_oversized_upload_is_rejected(client, student, academic):
    original_limit = settings.max_upload_size_bytes
    object.__setattr__(settings, "max_upload_size_bytes", 100)
    try:
        response = upload(
            client,
            str(student["token"]),
            academic,
            content=pdf_bytes(b"x" * 200),
        )
    finally:
        object.__setattr__(settings, "max_upload_size_bytes", original_limit)

    assert response.status_code == 413
    assert "too large" in response.json()["detail"]


def test_corrupted_pdf_is_rejected(client, student, academic):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=b"%PDF-1.4\nthis file has no end marker",
    )

    assert response.status_code == 400
    assert "corrupted" in response.json()["detail"]


def test_corrupted_image_is_rejected(client, student, academic):
    response = upload(
        client,
        str(student["token"]),
        academic,
        filename="broken.png",
        content=b"\x89PNG\r\n\x1a\nnot a complete png",
        content_type="image/png",
    )

    assert response.status_code == 400
    assert "corrupted" in response.json()["detail"]


def test_duplicate_upload_is_rejected(client, student, academic):
    content = pdf_bytes(b"duplicate-marker")

    first = upload(client, str(student["token"]), academic, content=content)
    assert first.status_code == 201

    second = upload(client, str(student["token"]), academic, content=content)
    assert second.status_code == 409
    assert second.json()["detail"] == "This file has already been uploaded."


def test_unauthenticated_upload_is_rejected(client, academic):
    response = client.post(
        "/api/documents/upload",
        data={
            "title": "Anonymous",
            "branch_id": str(academic["branch_id"]),
            "semester_id": str(academic["semester_id"]),
            "subject_id": str(academic["subject_id"]),
            "document_type": "pyq",
            "visibility": "shared",
        },
        files={"file": ("paper.pdf", pdf_bytes(), "application/pdf")},
    )

    assert response.status_code == 401


def test_path_traversal_filename_is_rejected(client, student, academic):
    response = upload(
        client,
        str(student["token"]),
        academic,
        filename="../../outside.pdf",
        content=pdf_bytes(),
    )

    assert response.status_code == 400
    assert "path separators" in response.json()["detail"]


def test_subject_branch_mismatch_is_rejected(client, student, academic):
    other_branch = make_branch()
    response = upload(
        client,
        str(student["token"]),
        {**academic, "branch_id": other_branch},
    )

    assert response.status_code == 422
    assert "does not belong" in response.json()["detail"]


def test_invalid_visibility_and_type_are_rejected(client, student, academic):
    bad_visibility = upload(
        client,
        str(student["token"]),
        academic,
        visibility="public",
    )
    bad_type = upload(
        client,
        str(student["token"]),
        academic,
        document_type="video",
    )

    assert bad_visibility.status_code == 422
    assert bad_type.status_code == 422


def test_student_cannot_approve_reject_or_remove(
    client, student, academic, admin_token
):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]
    headers = auth_header(str(student["token"]))

    responses = [
        client.post(
            f"/api/admin/documents/{document_id}/approve", headers=headers
        ),
        client.post(
            f"/api/admin/documents/{document_id}/reject",
            headers=headers,
            json={"reason": "Not suitable"},
        ),
        client.post(
            f"/api/admin/documents/{document_id}/remove",
            headers=headers,
            json={"reason": "Not suitable"},
        ),
        client.get("/api/admin/documents/pending", headers=headers),
        client.get(
            f"/api/admin/documents/{document_id}/moderation-history",
            headers=headers,
        ),
    ]

    assert all(response.status_code == 403 for response in responses)


def test_admin_can_approve_pending_document_and_history(
    client, student, academic, admin_token
):
    document = approved_shared_document(client, student, admin_token, academic)

    assert document["status"] == "approved"
    assert document["approved_at"] is not None
    assert document["approved_by"]["id"] is not None
    assert document["moderation_reason"] is None

    history = client.get(
        f"/api/admin/documents/{document['id']}/moderation-history",
        headers=auth_header(admin_token),
    )
    assert history.status_code == 200
    entries = history.json()["items"]
    assert len(entries) == 1
    assert entries[0]["previous_status"] == "pending"
    assert entries[0]["new_status"] == "approved"
    assert entries[0]["admin_name"] == "Moderation Admin"

    public = client.get(f"/api/documents?subject_id={academic['subject_id']}")
    assert document["id"] in {item["id"] for item in public.json()["items"]}


def test_admin_can_reject_with_reason_and_owner_sees_it(
    client, student, academic, admin_token
):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]

    response = client.post(
        f"/api/admin/documents/{document_id}/reject",
        headers=auth_header(admin_token),
        json={"reason": "The scan is unreadable."},
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "rejected"
    assert body["moderation_reason"] == "The scan is unreadable."
    assert body["approved_at"] is None

    contributions = client.get(
        "/api/documents/my-uploads",
        headers=auth_header(str(student["token"])),
    )
    item = next(
        item for item in contributions.json()["items"] if item["id"] == document_id
    )
    assert item["status"] == "rejected"
    assert item["moderation_reason"] == "The scan is unreadable."

    assert client.get(f"/api/documents/{document_id}").status_code == 404


def test_reject_without_a_reason_fails(client, student, academic, admin_token):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]
    headers = auth_header(admin_token)

    missing = client.post(
        f"/api/admin/documents/{document_id}/reject",
        headers=headers,
        json={},
    )
    blank = client.post(
        f"/api/admin/documents/{document_id}/reject",
        headers=headers,
        json={"reason": "   "},
    )
    short = client.post(
        f"/api/admin/documents/{document_id}/reject",
        headers=headers,
        json={"reason": "no"},
    )

    assert missing.status_code == 422
    assert blank.status_code == 422
    assert short.status_code == 422


def test_pending_document_is_not_public_or_downloadable(
    client, student, other_student, academic
):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]

    assert client.get(f"/api/documents/{document_id}").status_code == 404
    assert client.get(f"/api/documents/{document_id}/view").status_code == 404
    assert client.get(f"/api/documents/{document_id}/download").status_code == 401
    assert (
        client.get(
            f"/api/documents/{document_id}/download",
            headers=auth_header(str(student["token"])),
        ).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/documents/{document_id}/download",
            headers=auth_header(str(other_student["token"])),
        ).status_code
        == 404
    )


def test_owner_can_preview_pending_upload_but_others_cannot(
    client, student, other_student, academic, admin_token
):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]

    owner_view = client.get(
        f"/api/documents/{document_id}/view",
        headers=auth_header(str(student["token"])),
    )
    assert owner_view.status_code == 200
    assert owner_view.headers["content-type"].startswith("application/pdf")
    assert "inline" in owner_view.headers["content-disposition"]
    assert owner_view.content.startswith(b"%PDF-")

    assert (
        client.get(
            f"/api/documents/{document_id}/view",
            headers=auth_header(str(other_student["token"])),
        ).status_code
        == 404
    )
    assert client.get(f"/api/documents/{document_id}/view").status_code == 404

    admin_view = client.get(
        f"/api/documents/{document_id}/view",
        headers=auth_header(admin_token),
    )
    assert admin_view.status_code == 200

    # Preview access does not change the download policy.
    assert (
        client.get(
            f"/api/documents/{document_id}/download",
            headers=auth_header(str(student["token"])),
        ).status_code
        == 404
    )


def test_owner_can_preview_rejected_document_but_others_cannot(
    client, student, other_student, academic, admin_token
):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]
    rejected = client.post(
        f"/api/admin/documents/{document_id}/reject",
        headers=auth_header(admin_token),
        json={"reason": "The scan is unreadable."},
    )
    assert rejected.status_code == 200

    owner_view = client.get(
        f"/api/documents/{document_id}/view",
        headers=auth_header(str(student["token"])),
    )
    assert owner_view.status_code == 200
    assert owner_view.content.startswith(b"%PDF-")

    assert (
        client.get(
            f"/api/documents/{document_id}/view",
            headers=auth_header(str(other_student["token"])),
        ).status_code
        == 404
    )
    assert client.get(f"/api/documents/{document_id}/view").status_code == 404
    assert client.get(f"/api/documents/{document_id}").status_code == 404


def test_owner_cannot_preview_removed_document(
    client, student, academic, admin_token
):
    document = approved_shared_document(client, student, admin_token, academic)
    document_id = document["id"]

    removed = client.post(
        f"/api/admin/documents/{document_id}/remove",
        headers=auth_header(admin_token),
        json={"reason": "Copyright complaint."},
    )
    assert removed.status_code == 200

    assert (
        client.get(
            f"/api/documents/{document_id}/view",
            headers=auth_header(str(student["token"])),
        ).status_code
        == 404
    )


def test_guest_can_view_approved_shared_but_not_download(
    client, student, other_student, academic, admin_token
):
    document = approved_shared_document(client, student, admin_token, academic)
    document_id = document["id"]

    view = client.get(f"/api/documents/{document_id}/view")
    assert view.status_code == 200
    assert view.headers["content-type"].startswith("application/pdf")
    assert "inline" in view.headers["content-disposition"]
    assert view.headers["x-content-type-options"] == "nosniff"
    assert view.content.startswith(b"%PDF-")

    guest_download = client.get(f"/api/documents/{document_id}/download")
    assert guest_download.status_code == 401

    student_download = client.get(
        f"/api/documents/{document_id}/download",
        headers=auth_header(str(other_student["token"])),
    )
    assert student_download.status_code == 200
    assert "attachment" in student_download.headers["content-disposition"]
    assert student_download.content.startswith(b"%PDF-")


def test_removed_document_is_no_longer_public(
    client, student, academic, admin_token
):
    document = approved_shared_document(client, student, admin_token, academic)
    document_id = document["id"]

    removed = client.post(
        f"/api/admin/documents/{document_id}/remove",
        headers=auth_header(admin_token),
        json={"reason": "Copyright complaint."},
    )
    assert removed.status_code == 200
    assert removed.json()["status"] == "removed"
    assert removed.json()["moderation_reason"] == "Copyright complaint."

    assert client.get(f"/api/documents/{document_id}").status_code == 404
    assert client.get(f"/api/documents/{document_id}/view").status_code == 404
    assert (
        client.get(
            f"/api/documents/{document_id}/download",
            headers=auth_header(str(student["token"])),
        ).status_code
        == 404
    )

    listing = client.get(f"/api/documents?subject_id={academic['subject_id']}")
    assert document_id not in {item["id"] for item in listing.json()["items"]}

    history = client.get(
        f"/api/admin/documents/{document_id}/moderation-history",
        headers=auth_header(admin_token),
    ).json()["items"]
    assert [entry["new_status"] for entry in history] == ["approved", "removed"]
    assert history[-1]["reason"] == "Copyright complaint."


def test_remove_requires_a_reason_and_an_approved_document(
    client, student, academic, admin_token
):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]
    headers = auth_header(admin_token)

    no_reason = client.post(
        f"/api/admin/documents/{document_id}/remove",
        headers=headers,
        json={},
    )
    not_approved = client.post(
        f"/api/admin/documents/{document_id}/remove",
        headers=headers,
        json={"reason": "Policy violation"},
    )

    assert no_reason.status_code == 422
    assert not_approved.status_code == 409


def test_private_owner_can_view_and_download_but_others_cannot(
    client, student, other_student, academic
):
    created = upload(
        client,
        str(student["token"]),
        academic,
        filename="private.png",
        content=png_bytes(uuid4().bytes),
        content_type="image/png",
        visibility="private",
    )
    document_id = created.json()["id"]
    owner_headers = auth_header(str(student["token"]))
    other_headers = auth_header(str(other_student["token"]))

    assert client.get(f"/api/documents/{document_id}/view").status_code == 404
    assert client.get(f"/api/documents/{document_id}/download").status_code == 401
    assert (
        client.get(f"/api/documents/{document_id}/view", headers=other_headers).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/documents/{document_id}/download", headers=other_headers
        ).status_code
        == 404
    )

    owner_view = client.get(
        f"/api/documents/{document_id}/view", headers=owner_headers
    )
    assert owner_view.status_code == 200
    assert owner_view.headers["content-type"].startswith("image/png")

    owner_download = client.get(
        f"/api/documents/{document_id}/download", headers=owner_headers
    )
    assert owner_download.status_code == 200
    assert "attachment" in owner_download.headers["content-disposition"]


def test_private_library_is_owner_scoped(
    client, student, other_student, academic
):
    mine = upload(
        client,
        str(student["token"]),
        academic,
        filename="mine.png",
        content=png_bytes(b"mine"),
        content_type="image/png",
        visibility="private",
    )
    theirs = upload(
        client,
        str(other_student["token"]),
        academic,
        filename="theirs.png",
        content=png_bytes(b"theirs"),
        content_type="image/png",
        visibility="private",
    )

    my_library = client.get(
        "/api/documents/my-library",
        headers=auth_header(str(student["token"])),
    )
    other_library = client.get(
        "/api/documents/my-library",
        headers=auth_header(str(other_student["token"])),
    )

    my_ids = {item["id"] for item in my_library.json()["items"]}
    other_ids = {item["id"] for item in other_library.json()["items"]}
    assert mine.json()["id"] in my_ids
    assert theirs.json()["id"] not in my_ids
    assert theirs.json()["id"] in other_ids
    assert mine.json()["id"] not in other_ids

    assert (
        client.get(
            f"/api/documents/{theirs.json()['id']}/details",
            headers=auth_header(str(student["token"])),
        ).status_code
        == 404
    )


def test_my_uploads_is_owner_scoped(client, student, other_student, academic):
    created = upload(client, str(student["token"]), academic)

    mine = client.get(
        "/api/documents/my-uploads",
        headers=auth_header(str(student["token"])),
    )
    theirs = client.get(
        "/api/documents/my-uploads",
        headers=auth_header(str(other_student["token"])),
    )

    assert created.json()["id"] in {item["id"] for item in mine.json()["items"]}
    assert created.json()["id"] not in {
        item["id"] for item in theirs.json()["items"]
    }


def test_owner_can_soft_delete_a_private_document(
    client, student, academic
):
    created = upload(
        client,
        str(student["token"]),
        academic,
        filename="delete-me.png",
        content=png_bytes(b"delete-me"),
        content_type="image/png",
        visibility="private",
    )
    document_id = created.json()["id"]

    with SessionLocal() as db:
        document = db.get(Document, document_id)
        assert document is not None
        stored_path = settings.uploads_dir / document.file_path
        assert stored_path.is_file()

    deleted = client.delete(
        f"/api/documents/{document_id}",
        headers=auth_header(str(student["token"])),
    )
    assert deleted.status_code == 204
    assert not stored_path.exists()

    library = client.get(
        "/api/documents/my-library",
        headers=auth_header(str(student["token"])),
    )
    assert document_id not in {item["id"] for item in library.json()["items"]}

    with SessionLocal() as db:
        document = db.get(Document, document_id)
        assert document is not None
        assert document.status == "removed"
        assert document.moderation_reason == "Deleted by the owner."


def test_owner_cannot_delete_a_shared_document(
    client, student, academic
):
    created = upload(client, str(student["token"]), academic)

    response = client.delete(
        f"/api/documents/{created.json()['id']}",
        headers=auth_header(str(student["token"])),
    )

    assert response.status_code == 409


def test_admin_pending_list_only_contains_pending_shared(
    client, student, other_student, academic, admin_token
):
    pending = upload(client, str(student["token"]), academic)
    private = upload(
        client,
        str(other_student["token"]),
        academic,
        filename="private.png",
        content=png_bytes(b"private"),
        content_type="image/png",
        visibility="private",
    )
    approved = approved_shared_document(
        client, other_student, admin_token, academic
    )

    response = client.get(
        "/api/admin/documents/pending",
        headers=auth_header(admin_token),
    )
    assert response.status_code == 200
    ids = {item["id"] for item in response.json()["items"]}
    assert pending.json()["id"] in ids
    assert private.json()["id"] not in ids
    assert approved["id"] not in ids


def test_admin_routes_reject_guests_and_students(
    client, student, academic
):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]
    student_headers = auth_header(str(student["token"]))

    guest_checks = [
        client.get("/api/admin/documents/pending"),
        client.post(f"/api/admin/documents/{document_id}/approve"),
        client.post(
            f"/api/admin/documents/{document_id}/reject",
            json={"reason": "No reason accepted"},
        ),
        client.post(
            f"/api/admin/documents/{document_id}/remove",
            json={"reason": "No reason accepted"},
        ),
        client.get(
            f"/api/admin/documents/{document_id}/moderation-history"
        ),
        client.get(f"/api/admin/documents/{document_id}/preview"),
    ]
    assert all(response.status_code == 401 for response in guest_checks)

    student_checks = [
        client.get("/api/admin/documents/pending", headers=student_headers),
        client.post(
            f"/api/admin/documents/{document_id}/approve",
            headers=student_headers,
        ),
        client.get(
            f"/api/admin/documents/{document_id}/preview",
            headers=student_headers,
        ),
    ]
    assert all(response.status_code == 403 for response in student_checks)


def test_admin_can_preview_pending_document(
    client, student, academic, admin_token
):
    created = upload(client, str(student["token"]), academic)
    document_id = created.json()["id"]

    response = client.get(
        f"/api/admin/documents/{document_id}/preview",
        headers=auth_header(admin_token),
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/pdf")
    assert "inline" in response.headers["content-disposition"]
    assert response.content.startswith(b"%PDF-")


def test_public_responses_do_not_expose_storage_paths_or_hashes(
    client, student, academic, admin_token
):
    document = approved_shared_document(client, student, admin_token, academic)

    for response in [
        client.get("/api/documents"),
        client.get(f"/api/documents/{document['id']}"),
    ]:
        assert response.status_code == 200
        payload = response.text
        assert "file_path" not in payload
        assert "sha256_hash" not in payload
        assert "shared/" not in payload
        assert "private/" not in payload


def test_student_cannot_change_document_ownership(
    client, student, other_student, academic
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        extra={"owner_id": str(other_student["id"])},
    )

    assert response.status_code == 201, response.text
    assert response.json()["owner_id"] == student["id"]

    details = client.get(
        f"/api/documents/{response.json()['id']}/details",
        headers=auth_header(str(student["token"])),
    )
    assert details.status_code == 200
    assert details.json()["owner_id"] == student["id"]


def test_private_document_details_are_owner_or_admin_only(
    client, student, other_student, academic, admin_token
):
    created = upload(
        client,
        str(student["token"]),
        academic,
        filename="details.png",
        content=png_bytes(b"details"),
        content_type="image/png",
        visibility="private",
    )
    document_id = created.json()["id"]

    assert (
        client.get(
            f"/api/documents/{document_id}/details",
            headers=auth_header(str(student["token"])),
        ).status_code
        == 200
    )
    assert (
        client.get(
            f"/api/documents/{document_id}/details",
            headers=auth_header(str(other_student["token"])),
        ).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/documents/{document_id}/details",
            headers=auth_header(admin_token),
        ).status_code
        == 200
    )
    assert client.get(f"/api/documents/{document_id}/details").status_code == 401


def test_moderation_logs_are_preserved(client, student, academic, admin_token):
    document = approved_shared_document(client, student, admin_token, academic)
    document_id = document["id"]

    client.post(
        f"/api/admin/documents/{document_id}/remove",
        headers=auth_header(admin_token),
        json={"reason": "Removed after review."},
    )

    with SessionLocal() as db:
        logs = db.scalars(
            select(DocumentModerationLog)
            .where(DocumentModerationLog.document_id == document_id)
            .order_by(DocumentModerationLog.id)
        ).all()
        assert len(logs) == 2
        assert logs[0].previous_status == "pending"
        assert logs[0].new_status == "approved"
        assert logs[1].previous_status == "approved"
        assert logs[1].new_status == "removed"
        assert logs[1].reason == "Removed after review."
