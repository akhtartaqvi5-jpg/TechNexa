"""Phase 5A page-level extraction, OCR, lifecycle, and permission tests."""

from __future__ import annotations

import hashlib
import io
import threading
from dataclasses import replace
from pathlib import Path
from uuid import uuid4

import fitz
import pytest
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy import func, select

from app.core.config import settings
from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models import Branch, Document, DocumentPage, Semester, Subject, User
from app.services import document_processor
from app.services.document_processor import (
    PAGE_FAILED,
    PAGE_NEEDS_REVIEW,
    PROCESSING_COMPLETED,
    PROCESSING_FAILED,
    PROCESSING_PENDING,
    PROCESSING_PROCESSING,
    ProcessingError,
    UnsupportedDocumentError,
    _page_from_ocr,
    extract_document,
    ocr_available,
    process_document,
    recover_interrupted_documents,
    schedule_document_processing,
)
from app.services.document_storage import build_storage_path, store_upload

PASSWORD = "TechNexa123"


def unique_email(prefix: str) -> str:
    return f"{prefix}-{uuid4().hex}@example.com"


def unique_code(prefix: str) -> str:
    return f"{prefix}{uuid4().hex[:8].upper()}"


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def make_branch() -> int:
    code = unique_code("B")
    with SessionLocal() as db:
        branch = Branch(name=f"Processing Branch {code}", code=code)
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
            name=f"Processing Subject {code}",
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
        json={"name": "Processing Student", "email": email, "password": PASSWORD},
    )
    assert register.status_code == 201, register.text
    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": PASSWORD},
    )
    assert login.status_code == 200, login.text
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
            name="Processing Admin",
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
    assert login.status_code == 200, login.text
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


@pytest.fixture
def manual_processing(monkeypatch):
    """Disable auto-scheduling so tests control when processing runs."""
    disabled = replace(document_processor.settings, processing_enabled=False)
    monkeypatch.setattr(document_processor, "settings", disabled)
    yield disabled


def typed_pdf(pages: list[str]) -> bytes:
    document = fitz.open()
    for text in pages:
        page = document.new_page()
        if text:
            page.insert_textbox(
                fitz.Rect(72, 72, 520, 720),
                text,
                fontsize=14,
                lineheight=1.4,
            )
    data = document.tobytes()
    document.close()
    return data


def text_image_bytes(
    text: str,
    *,
    fmt: str = "PNG",
    size: tuple[int, int] = (1400, 520),
) -> bytes:
    image = Image.new("RGB", size, "white")
    draw = ImageDraw.Draw(image)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 44)
    except OSError:
        font = ImageFont.load_default(size=44)
    draw.multiline_text((50, 60), text, fill="black", font=font, spacing=30)

    buffer = io.BytesIO()
    image.save(buffer, format=fmt)
    return buffer.getvalue()


def scanned_pdf_bytes(text: str) -> bytes:
    image_data = text_image_bytes(text)
    document = fitz.open()
    page = document.new_page(width=612, height=792)
    page.insert_image(page.rect, stream=image_data)
    data = document.tobytes()
    document.close()
    return data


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
    title: str = "Processing Paper",
):
    data = {
        "title": title,
        "branch_id": str(academic["branch_id"]),
        "semester_id": str(academic["semester_id"]),
        "subject_id": str(academic["subject_id"]),
        "document_type": document_type,
        "visibility": visibility,
    }
    return client.post(
        "/api/documents/upload",
        headers=auth_header(token),
        data=data,
        files={
            "file": (
                filename,
                content if content is not None else typed_pdf(["Question 1: Define an array."]),
                content_type,
            )
        },
    )


def create_document_record(
    *,
    owner_id: int,
    subject_id: int | None,
    content: bytes,
    filename: str,
    mime_type: str,
    visibility: str = "private",
    status: str = "approved",
    processing_status: str = PROCESSING_PENDING,
) -> int:
    extension = Path(filename).suffix.lower()
    relative_path = build_storage_path(visibility, extension)
    store_upload(relative_path, content)

    with SessionLocal() as db:
        document = Document(
            title=f"Processing {uuid4().hex[:8]}",
            document_type="notes",
            visibility=visibility,
            status=status,
            file_path=relative_path,
            original_filename=filename,
            mime_type=mime_type,
            file_size=len(content),
            sha256_hash=hashlib.sha256(content).hexdigest(),
            owner_id=owner_id,
            subject_id=subject_id,
            processing_status=processing_status,
        )
        db.add(document)
        db.commit()
        db.refresh(document)
        return document.id


def document_state(document_id: int) -> Document:
    with SessionLocal() as db:
        document = db.get(Document, document_id)
        assert document is not None
        db.expunge(document)
        return document


def page_rows(document_id: int) -> list[DocumentPage]:
    with SessionLocal() as db:
        rows = list(
            db.scalars(
                select(DocumentPage)
                .where(DocumentPage.document_id == document_id)
                .order_by(DocumentPage.page_number)
            ).all()
        )
        for row in rows:
            db.expunge(row)
        return rows


# ---------------------------------------------------------------------------
# PDF extraction
# ---------------------------------------------------------------------------


def test_typed_pdf_lifecycle_and_page_endpoint(
    client, student, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=typed_pdf(
            ["Question 1: Define an array.\nAn array stores elements of one type."]
        ),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]
    assert response.json()["processing_status"] == PROCESSING_PENDING
    assert response.json()["page_count"] is None

    pending = client.get(
        f"/api/documents/{document_id}/processing-status",
        headers=auth_header(str(student["token"])),
    )
    assert pending.status_code == 200, pending.text
    assert pending.json()["processing_status"] == PROCESSING_PENDING
    assert pending.json()["pages_total"] == 0

    process_document(document_id)

    state = document_state(document_id)
    assert state.processing_status == PROCESSING_COMPLETED
    assert state.page_count == 1
    assert state.processed_at is not None
    assert state.processing_error is None

    status = client.get(
        f"/api/documents/{document_id}/processing-status",
        headers=auth_header(str(student["token"])),
    )
    assert status.status_code == 200, status.text
    body = status.json()
    assert body["processing_status"] == PROCESSING_COMPLETED
    assert body["page_count"] == 1
    assert body["pages_total"] == 1
    assert body["pages_completed"] == 1
    assert isinstance(body["ocr_available"], bool)

    pages = client.get(
        f"/api/documents/{document_id}/pages",
        headers=auth_header(str(student["token"])),
    )
    assert pages.status_code == 200, pages.text
    page_body = pages.json()
    assert page_body["total"] == 1
    assert page_body["items"][0]["page_number"] == 1
    assert page_body["items"][0]["extraction_method"] == "pdf_text"
    assert page_body["items"][0]["processing_status"] == "completed"
    assert page_body["items"][0]["confidence"] is None
    assert "Question 1" in page_body["items"][0]["extracted_text"]
    assert "array" in page_body["items"][0]["extracted_text"]


def test_multipage_pdf_preserves_original_page_numbers(
    client, student, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=typed_pdf(
            [
                "Page one: Introduction to data structures.",
                "Page two: Stacks and queues.",
                "Page three: Binary trees.",
            ]
        ),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]

    process_document(document_id)

    rows = page_rows(document_id)
    assert [row.page_number for row in rows] == [1, 2, 3]
    assert "Page one" in rows[0].extracted_text
    assert "Page two" in rows[1].extracted_text
    assert "Page three" in rows[2].extracted_text
    assert document_state(document_id).page_count == 3


def test_empty_pdf_page_is_not_marked_as_typed_success(
    client, student, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=typed_pdf(["Question 1: What is a linked list?", ""]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]

    process_document(document_id)

    rows = page_rows(document_id)
    assert len(rows) == 2
    assert rows[0].processing_status == "completed"
    assert rows[0].extraction_method == "pdf_text"
    assert rows[1].page_number == 2
    assert rows[1].extraction_method == "ocr"
    assert rows[1].extracted_text == ""
    assert rows[1].processing_status in {PAGE_NEEDS_REVIEW, PAGE_FAILED}
    assert document_state(document_id).processing_status == PROCESSING_COMPLETED


def test_corrupted_pdf_fails_safely_without_leaking_paths(
    client, student, academic, manual_processing
):
    corrupted = b"%PDF-1.4\nthis is not a real pdf body\n%%EOF\n"
    document_id = create_document_record(
        owner_id=int(student["id"]),
        subject_id=academic["subject_id"],
        content=corrupted,
        filename="corrupt.pdf",
        mime_type="application/pdf",
    )

    process_document(document_id)

    state = document_state(document_id)
    assert state.processing_status == PROCESSING_FAILED
    assert state.processed_at is not None
    assert state.processing_error
    assert "backend" not in state.processing_error.lower()
    assert "uploads" not in state.processing_error.lower()
    assert page_rows(document_id) == []


# ---------------------------------------------------------------------------
# OCR
# ---------------------------------------------------------------------------


@pytest.mark.skipif(not ocr_available(), reason="Tesseract is not installed")
def test_scanned_pdf_uses_local_ocr(client, student, academic, manual_processing):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=scanned_pdf_bytes(
            "Question 1: Define an array.\nAn array stores elements of one type."
        ),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]

    process_document(document_id)

    rows = page_rows(document_id)
    assert len(rows) == 1
    page = rows[0]
    assert page.page_number == 1
    assert page.extraction_method == "ocr"
    assert "Question" in page.extracted_text
    assert "array" in page.extracted_text.lower()
    assert page.confidence is not None
    assert page.confidence > 0
    assert page.processing_status in {"completed", PAGE_NEEDS_REVIEW}


@pytest.mark.skipif(not ocr_available(), reason="Tesseract is not installed")
@pytest.mark.parametrize(
    ("filename", "mime_type", "image_format"),
    [
        ("scan.png", "image/png", "PNG"),
        ("scan.jpg", "image/jpeg", "JPEG"),
        ("scan.jpeg", "image/jpeg", "JPEG"),
    ],
)
def test_image_ocr_for_png_and_jpeg(
    client,
    student,
    academic,
    manual_processing,
    filename,
    mime_type,
    image_format,
):
    content = text_image_bytes(
        "Question 2: Explain binary search.",
        fmt=image_format,
    )
    document_id = create_document_record(
        owner_id=int(student["id"]),
        subject_id=academic["subject_id"],
        content=content,
        filename=filename,
        mime_type=mime_type,
    )

    process_document(document_id)

    rows = page_rows(document_id)
    assert len(rows) == 1
    assert rows[0].page_number == 1
    assert rows[0].extraction_method == "ocr"
    assert "binary" in rows[0].extracted_text.lower()
    assert rows[0].confidence is not None
    assert rows[0].processing_status in {"completed", PAGE_NEEDS_REVIEW}
    assert document_state(document_id).processing_status == PROCESSING_COMPLETED


def test_low_confidence_ocr_page_is_flagged_for_review(monkeypatch):
    monkeypatch.setattr(
        document_processor,
        "ocr_image",
        lambda _image, psm=6: ("unclear handwriting", 12.0),
    )

    page = _page_from_ocr(Image.new("RGB", (20, 20)), page_number=4, psm=6)

    assert page.page_number == 4
    assert page.processing_status == PAGE_NEEDS_REVIEW
    assert page.confidence == 12.0
    assert page.extracted_text == "unclear handwriting"
    assert page.error_message is not None
    assert "threshold" in page.error_message


def test_empty_ocr_result_is_flagged_without_fabricated_text(monkeypatch):
    monkeypatch.setattr(
        document_processor,
        "ocr_image",
        lambda _image, psm=6: ("", None),
    )

    page = _page_from_ocr(Image.new("RGB", (20, 20)), page_number=1, psm=6)

    assert page.processing_status == PAGE_NEEDS_REVIEW
    assert page.extracted_text == ""
    assert page.confidence is None
    assert page.error_message == "No text was recognized on this page."


def test_unsupported_image_type_is_rejected_by_processor(tmp_path):
    path = tmp_path / "animation.gif"
    path.write_bytes(b"GIF89a" + b"\x00" * 32)

    with pytest.raises(UnsupportedDocumentError):
        extract_document(path, "image/gif")


def test_corrupted_pdf_raises_processing_error(tmp_path):
    path = tmp_path / "broken.pdf"
    path.write_bytes(b"%PDF-1.4\nnot a real pdf\n%%EOF\n")

    with pytest.raises(ProcessingError):
        extract_document(path, "application/pdf")


# ---------------------------------------------------------------------------
# Lifecycle, recovery, and duplicate prevention
# ---------------------------------------------------------------------------


def test_reprocessing_replaces_pages_without_duplicates(
    client, student, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=typed_pdf(["Question 1: Define a stack."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]

    process_document(document_id)
    assert len(page_rows(document_id)) == 1

    reprocess = client.post(
        f"/api/documents/{document_id}/reprocess",
        headers=auth_header(str(student["token"])),
    )
    assert reprocess.status_code == 200, reprocess.text
    body = reprocess.json()
    assert body["processing_status"] == PROCESSING_PENDING
    assert body["queued"] is False
    assert body["pages_total"] == 0
    assert page_rows(document_id) == []

    process_document(document_id)

    rows = page_rows(document_id)
    assert len(rows) == 1
    assert rows[0].page_number == 1
    with SessionLocal() as db:
        duplicate_count = db.scalar(
            select(func.count(DocumentPage.id)).where(
                DocumentPage.document_id == document_id
            )
        )
    assert duplicate_count == 1


def test_reprocess_while_processing_is_rejected(
    client, student, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=typed_pdf(["Question 1: Define a queue."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]

    with SessionLocal() as db:
        document = db.get(Document, document_id)
        assert document is not None
        document.processing_status = PROCESSING_PROCESSING
        db.commit()

    reprocess = client.post(
        f"/api/documents/{document_id}/reprocess",
        headers=auth_header(str(student["token"])),
    )
    assert reprocess.status_code == 409
    assert "already being processed" in reprocess.json()["detail"]


def test_recovery_resets_interrupted_processing_rows(
    client, student, academic, manual_processing
):
    document_id = create_document_record(
        owner_id=int(student["id"]),
        subject_id=academic["subject_id"],
        content=typed_pdf(["Question 1: Recovery test."]),
        filename="recovery.pdf",
        mime_type="application/pdf",
        processing_status=PROCESSING_PROCESSING,
    )

    recovered = recover_interrupted_documents()

    assert recovered >= 1
    assert document_state(document_id).processing_status == PROCESSING_PENDING


def test_duplicate_scheduling_is_prevented(monkeypatch):
    started = threading.Event()
    release = threading.Event()

    def slow_process(_document_id: int) -> None:
        started.set()
        assert release.wait(timeout=10)

    monkeypatch.setattr(document_processor, "process_document", slow_process)

    document_id = 987654
    try:
        assert schedule_document_processing(document_id) is True
        assert started.wait(timeout=10)
        assert schedule_document_processing(document_id) is False
        assert document_processor.pending_job_count() == 1
    finally:
        release.set()

    for _ in range(100):
        if document_processor.pending_job_count() == 0:
            break
        threading.Event().wait(0.01)
    assert document_processor.pending_job_count() == 0


# ---------------------------------------------------------------------------
# Permissions
# ---------------------------------------------------------------------------


def test_guest_cannot_read_processing_results(
    client, student, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=typed_pdf(["Question 1: Private extraction text."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]
    process_document(document_id)

    assert client.get(f"/api/documents/{document_id}/pages").status_code == 401
    assert (
        client.get(f"/api/documents/{document_id}/processing-status").status_code
        == 401
    )
    assert client.post(f"/api/documents/{document_id}/reprocess").status_code == 401


def test_student_cannot_read_another_students_extracted_text(
    client, student, other_student, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        content=typed_pdf(["Question 1: Only the owner may read this."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]
    process_document(document_id)

    headers = auth_header(str(other_student["token"]))
    assert client.get(f"/api/documents/{document_id}/pages", headers=headers).status_code == 404
    assert (
        client.get(
            f"/api/documents/{document_id}/processing-status", headers=headers
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/documents/{document_id}/reprocess", headers=headers
        ).status_code
        == 404
    )


def test_pending_shared_document_text_is_not_public(
    client, student, other_student, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        visibility="shared",
        content=typed_pdf(["Question 1: Pending shared text."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]
    process_document(document_id)

    assert client.get(f"/api/documents/{document_id}").status_code == 404
    assert client.get(f"/api/documents/{document_id}/pages").status_code == 401
    assert (
        client.get(
            f"/api/documents/{document_id}/pages",
            headers=auth_header(str(other_student["token"])),
        ).status_code
        == 404
    )
    owner_pages = client.get(
        f"/api/documents/{document_id}/pages",
        headers=auth_header(str(student["token"])),
    )
    assert owner_pages.status_code == 200
    assert "Pending shared text" in owner_pages.json()["items"][0]["extracted_text"]


def test_approved_shared_document_keeps_public_view_but_not_text(
    client, student, other_student, admin_token, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        visibility="shared",
        content=typed_pdf(["Question 1: Approved shared text."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]
    process_document(document_id)

    approve = client.post(
        f"/api/admin/documents/{document_id}/approve",
        headers=auth_header(admin_token),
    )
    assert approve.status_code == 200, approve.text

    public = client.get(f"/api/documents/{document_id}")
    assert public.status_code == 200
    assert "extracted_text" not in public.json()
    assert "pages" not in public.json()

    assert client.get(f"/api/documents/{document_id}/pages").status_code == 401
    assert (
        client.get(
            f"/api/documents/{document_id}/pages",
            headers=auth_header(str(other_student["token"])),
        ).status_code
        == 404
    )
    owner = client.get(
        f"/api/documents/{document_id}/pages",
        headers=auth_header(str(student["token"])),
    )
    assert owner.status_code == 200


def test_private_document_text_is_owner_and_admin_only(
    client, student, other_student, admin_token, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        visibility="private",
        document_type="notes",
        content=typed_pdf(["Question 1: Private library text."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]
    process_document(document_id)

    owner = client.get(
        f"/api/documents/{document_id}/pages",
        headers=auth_header(str(student["token"])),
    )
    assert owner.status_code == 200
    assert "Private library text" in owner.json()["items"][0]["extracted_text"]

    other = client.get(
        f"/api/documents/{document_id}/pages",
        headers=auth_header(str(other_student["token"])),
    )
    assert other.status_code == 404

    admin = client.get(
        f"/api/documents/{document_id}/pages",
        headers=auth_header(admin_token),
    )
    assert admin.status_code == 200
    assert "Private library text" in admin.json()["items"][0]["extracted_text"]

    assert client.get(f"/api/documents/{document_id}/pages").status_code == 401


def test_rejected_shared_document_text_is_not_public(
    client, student, other_student, admin_token, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        visibility="shared",
        content=typed_pdf(["Question 1: Rejected shared text."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]
    process_document(document_id)

    reject = client.post(
        f"/api/admin/documents/{document_id}/reject",
        headers=auth_header(admin_token),
        json={"reason": "The scan is unreadable."},
    )
    assert reject.status_code == 200, reject.text

    assert client.get(f"/api/documents/{document_id}").status_code == 404
    assert client.get(f"/api/documents/{document_id}/pages").status_code == 401
    assert (
        client.get(
            f"/api/documents/{document_id}/pages",
            headers=auth_header(str(other_student["token"])),
        ).status_code
        == 404
    )
    owner = client.get(
        f"/api/documents/{document_id}/pages",
        headers=auth_header(str(student["token"])),
    )
    assert owner.status_code == 200


def test_admin_can_inspect_processing_status_and_reprocess(
    client, student, admin_token, academic, manual_processing
):
    response = upload(
        client,
        str(student["token"]),
        academic,
        visibility="private",
        content=typed_pdf(["Question 1: Admin inspection."]),
    )
    assert response.status_code == 201, response.text
    document_id = response.json()["id"]
    process_document(document_id)

    status = client.get(
        f"/api/documents/{document_id}/processing-status",
        headers=auth_header(admin_token),
    )
    assert status.status_code == 200
    assert status.json()["processing_status"] == PROCESSING_COMPLETED

    reprocess = client.post(
        f"/api/documents/{document_id}/reprocess",
        headers=auth_header(admin_token),
    )
    assert reprocess.status_code == 200
    assert reprocess.json()["processing_status"] == PROCESSING_PENDING


def test_handwriting_interface_reports_unavailable_without_fabricating():
    from PIL import Image

    from app.services.handwriting import (
        HandwritingUnavailableError,
        get_handwriting_recognizer,
    )

    recognizer = get_handwriting_recognizer()
    with pytest.raises(HandwritingUnavailableError):
        recognizer.recognize(Image.new("RGB", (10, 10), "white"))
