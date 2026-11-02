"""Phase 4A catalogue, authorization, and repository visibility tests."""

from uuid import uuid4

import pytest
from sqlalchemy import select

from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models import Branch, Document, Semester, Subject, User

PASSWORD = "TechNexa123"


def unique_email(prefix: str) -> str:
    return f"{prefix}-{uuid4().hex}@example.com"


def unique_branch_code() -> str:
    return f"B{uuid4().hex[:8].upper()}"


def unique_subject_code() -> str:
    return f"S-{uuid4().hex[:10].upper()}"


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def make_branch() -> tuple[int, str]:
    code = unique_branch_code()
    with SessionLocal() as db:
        branch = Branch(name=f"Test Branch {code}", code=code)
        db.add(branch)
        db.commit()
        db.refresh(branch)
        return branch.id, branch.code


def make_semester(number: int) -> int:
    with SessionLocal() as db:
        semester = db.scalar(select(Semester).where(Semester.number == number))
        if semester is not None:
            return semester.id

        semester = Semester(number=number)
        db.add(semester)
        db.commit()
        db.refresh(semester)
        return semester.id


def make_subject(branch_id: int, semester_id: int, code: str | None = None) -> int:
    subject_code = code or unique_subject_code()
    with SessionLocal() as db:
        subject = Subject(
            name=f"Test Subject {subject_code}",
            code=subject_code,
            branch_id=branch_id,
            semester_id=semester_id,
        )
        db.add(subject)
        db.commit()
        db.refresh(subject)
        return subject.id


def make_user(role: str = "student") -> int:
    email = unique_email(role)
    with SessionLocal() as db:
        user = User(
            name=f"Test {role.title()}",
            email=email,
            password_hash=hash_password(PASSWORD),
            role=role,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user.id


def make_document(
    *,
    subject_id: int,
    owner_id: int,
    status: str,
    visibility: str,
    title: str | None = None,
    exam_year: int | None = None,
) -> int:
    with SessionLocal() as db:
        document = Document(
            title=title or f"Document {uuid4().hex[:8]}",
            document_type="pyq",
            visibility=visibility,
            status=status,
            file_path=f"documents/{uuid4().hex}.pdf",
            owner_id=owner_id,
            subject_id=subject_id,
            exam_year=exam_year,
        )
        db.add(document)
        db.commit()
        db.refresh(document)
        return document.id


def create_admin_token(client) -> str:
    email = unique_email("admin")
    with SessionLocal() as db:
        admin = User(
            name="Catalogue Admin",
            email=email,
            password_hash=hash_password(PASSWORD),
            role="admin",
        )
        db.add(admin)
        db.commit()

    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": PASSWORD},
    )
    assert response.status_code == 200
    return response.json()["access_token"]


@pytest.fixture
def admin_token(client) -> str:
    return create_admin_token(client)


@pytest.fixture
def student_token(client) -> str:
    email = unique_email("student")
    register = client.post(
        "/api/auth/register",
        json={"name": "Catalogue Student", "email": email, "password": PASSWORD},
    )
    assert register.status_code == 201

    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": PASSWORD},
    )
    assert login.status_code == 200
    return login.json()["access_token"]


def test_public_branch_listing(client):
    branch_id, code = make_branch()

    response = client.get("/api/branches")

    assert response.status_code == 200
    branches = response.json()
    assert any(branch["id"] == branch_id and branch["code"] == code for branch in branches)

    detail = client.get(f"/api/branches/{branch_id}")
    assert detail.status_code == 200
    assert detail.json()["code"] == code
    assert detail.json()["name"].startswith("Test Branch")


def test_public_semester_listing(client):
    semester_id = make_semester(1)

    response = client.get("/api/semesters")

    assert response.status_code == 200
    semesters = response.json()
    assert any(
        semester["id"] == semester_id and semester["number"] == 1
        for semester in semesters
    )


def test_public_subject_listing(client):
    branch_id, _ = make_branch()
    semester_id = make_semester(2)
    subject_id = make_subject(branch_id, semester_id)

    response = client.get(f"/api/subjects?q={unique_subject_code()}")

    # The unique query has no matches; fetch by branch to verify the payload.
    assert response.status_code == 200
    assert response.json()["items"] == []

    response = client.get(f"/api/subjects?branch_id={branch_id}")
    assert response.status_code == 200
    body = response.json()
    assert body["total"] >= 1
    item = next(item for item in body["items"] if item["id"] == subject_id)
    assert item["branch"]["id"] == branch_id
    assert item["semester"]["id"] == semester_id


def test_subject_filtering_by_branch(client):
    first_branch, _ = make_branch()
    second_branch, _ = make_branch()
    semester_id = make_semester(3)
    first_subject = make_subject(first_branch, semester_id)
    second_subject = make_subject(second_branch, semester_id)

    response = client.get(f"/api/subjects?branch_id={first_branch}&page_size=100")

    assert response.status_code == 200
    ids = {item["id"] for item in response.json()["items"]}
    assert first_subject in ids
    assert second_subject not in ids


def test_subject_filtering_by_semester(client):
    branch_id, _ = make_branch()
    first_semester = make_semester(4)
    second_semester = make_semester(5)
    first_subject = make_subject(branch_id, first_semester)
    second_subject = make_subject(branch_id, second_semester)

    response = client.get(f"/api/subjects?semester_id={first_semester}&page_size=100")

    assert response.status_code == 200
    ids = {item["id"] for item in response.json()["items"]}
    assert first_subject in ids
    assert second_subject not in ids


def test_admin_can_create_a_branch(client, admin_token):
    code = unique_branch_code().lower()
    response = client.post(
        "/api/admin/branches",
        headers=auth_header(admin_token),
        json={"name": f"Admin Branch {code}", "code": code},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["code"] == code.upper()
    assert body["name"] == f"Admin Branch {code}"
    assert body["created_at"]

    listing = client.get("/api/branches")
    assert any(branch["id"] == body["id"] for branch in listing.json())


def test_admin_can_create_a_subject(client, admin_token):
    branch_id, _ = make_branch()
    semester_id = make_semester(6)
    code = unique_subject_code()

    response = client.post(
        "/api/admin/subjects",
        headers=auth_header(admin_token),
        json={
            "name": "Signals and Systems",
            "code": code,
            "branch_id": branch_id,
            "semester_id": semester_id,
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["code"] == code
    assert body["branch"]["id"] == branch_id
    assert body["semester"]["id"] == semester_id


def test_student_cannot_create_a_branch(client, student_token):
    response = client.post(
        "/api/admin/branches",
        headers=auth_header(student_token),
        json={"name": "Blocked Branch", "code": unique_branch_code()},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Admin access required."


def test_unauthenticated_user_cannot_manage_academic_records(client):
    branch_response = client.post(
        "/api/admin/branches",
        json={"name": "Anonymous Branch", "code": unique_branch_code()},
    )
    subject_response = client.post(
        "/api/admin/subjects",
        json={
            "name": "Anonymous Subject",
            "code": unique_subject_code(),
            "branch_id": 1,
            "semester_id": 1,
        },
    )

    assert branch_response.status_code == 401
    assert subject_response.status_code == 401


def test_invalid_branch_or_semester_references_are_rejected(client, admin_token):
    branch_id, _ = make_branch()
    semester_id = make_semester(7)

    invalid_branch = client.post(
        "/api/admin/subjects",
        headers=auth_header(admin_token),
        json={
            "name": "Invalid Branch Subject",
            "code": unique_subject_code(),
            "branch_id": 999_999,
            "semester_id": semester_id,
        },
    )
    invalid_semester = client.post(
        "/api/admin/subjects",
        headers=auth_header(admin_token),
        json={
            "name": "Invalid Semester Subject",
            "code": unique_subject_code(),
            "branch_id": branch_id,
            "semester_id": 999_999,
        },
    )

    assert invalid_branch.status_code == 422
    assert invalid_branch.json()["detail"] == "Branch not found."
    assert invalid_semester.status_code == 422
    assert invalid_semester.json()["detail"] == "Semester not found."


def test_duplicate_subject_codes_are_rejected(client, admin_token):
    branch_id, _ = make_branch()
    semester_id = make_semester(8)
    code = unique_subject_code()
    make_subject(branch_id, semester_id, code=code)

    response = client.post(
        "/api/admin/subjects",
        headers=auth_header(admin_token),
        json={
            "name": "Duplicate Code Subject",
            "code": code,
            "branch_id": branch_id,
            "semester_id": semester_id,
        },
    )

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "A subject with this code already exists in this branch."
    )


def test_public_documents_only_return_approved_shared_metadata(client):
    branch_id, _ = make_branch()
    semester_id = make_semester(1)
    subject_id = make_subject(branch_id, semester_id)
    owner_id = make_user()
    visible_id = make_document(
        subject_id=subject_id,
        owner_id=owner_id,
        status="approved",
        visibility="shared",
        title="Approved Shared PYQ",
        exam_year=2025,
    )

    response = client.get(f"/api/documents?subject_id={subject_id}")

    assert response.status_code == 200
    body = response.json()
    item = next(item for item in body["items"] if item["id"] == visible_id)
    assert item["title"] == "Approved Shared PYQ"
    assert item["status"] == "approved"
    assert item["visibility"] == "shared"
    assert item["exam_year"] == 2025
    assert item["branch"]["id"] == branch_id
    assert item["semester"]["id"] == semester_id
    assert "file_path" not in item
    assert "owner_id" not in item

    detail = client.get(f"/api/documents/{visible_id}")
    assert detail.status_code == 200
    assert detail.json()["id"] == visible_id


def test_pending_rejected_and_removed_documents_are_excluded(client):
    branch_id, _ = make_branch()
    semester_id = make_semester(2)
    subject_id = make_subject(branch_id, semester_id)
    owner_id = make_user()

    hidden_ids = {
        make_document(
            subject_id=subject_id,
            owner_id=owner_id,
            status="pending",
            visibility="shared",
        ),
        make_document(
            subject_id=subject_id,
            owner_id=owner_id,
            status="rejected",
            visibility="shared",
        ),
        make_document(
            subject_id=subject_id,
            owner_id=owner_id,
            status="removed",
            visibility="shared",
        ),
    }

    response = client.get(f"/api/documents?subject_id={subject_id}")

    assert response.status_code == 200
    returned_ids = {item["id"] for item in response.json()["items"]}
    assert returned_ids.isdisjoint(hidden_ids)

    for document_id in hidden_ids:
        assert client.get(f"/api/documents/{document_id}").status_code == 404


def test_private_documents_are_excluded(client):
    branch_id, _ = make_branch()
    semester_id = make_semester(3)
    subject_id = make_subject(branch_id, semester_id)
    owner_id = make_user()

    private_id = make_document(
        subject_id=subject_id,
        owner_id=owner_id,
        status="approved",
        visibility="private",
    )

    response = client.get(f"/api/documents?subject_id={subject_id}")

    assert response.status_code == 200
    returned_ids = {item["id"] for item in response.json()["items"]}
    assert private_id not in returned_ids
    assert client.get(f"/api/documents/{private_id}").status_code == 404


def test_referenced_catalogue_records_cannot_be_deleted(client, admin_token):
    branch_id, _ = make_branch()
    semester_id = make_semester(4)
    subject_id = make_subject(branch_id, semester_id)
    owner_id = make_user()
    make_document(
        subject_id=subject_id,
        owner_id=owner_id,
        status="pending",
        visibility="private",
    )

    branch_response = client.delete(
        f"/api/admin/branches/{branch_id}",
        headers=auth_header(admin_token),
    )
    semester_response = client.delete(
        f"/api/admin/semesters/{semester_id}",
        headers=auth_header(admin_token),
    )
    subject_response = client.delete(
        f"/api/admin/subjects/{subject_id}",
        headers=auth_header(admin_token),
    )

    assert branch_response.status_code == 409
    assert semester_response.status_code == 409
    assert subject_response.status_code == 409


def test_duplicate_semester_numbers_are_rejected(client, admin_token):
    make_semester(1)

    response = client.post(
        "/api/admin/semesters",
        headers=auth_header(admin_token),
        json={"number": 1},
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Semester 1 already exists."


def test_student_cannot_manage_semesters_or_subjects(client, student_token):
    headers = auth_header(student_token)

    responses = [
        client.post("/api/admin/semesters", headers=headers, json={"number": 1}),
        client.post(
            "/api/admin/subjects",
            headers=headers,
            json={
                "name": "Blocked Subject",
                "code": unique_subject_code(),
                "branch_id": 1,
                "semester_id": 1,
            },
        ),
        client.patch(
            "/api/admin/branches/1",
            headers=headers,
            json={"name": "Blocked Branch"},
        ),
        client.delete("/api/admin/branches/1", headers=headers),
    ]

    assert all(response.status_code == 403 for response in responses)


def test_admin_can_update_and_delete_unreferenced_records(client, admin_token):
    headers = auth_header(admin_token)
    code = unique_branch_code()

    created_branch = client.post(
        "/api/admin/branches",
        headers=headers,
        json={"name": f"Editable Branch {code}", "code": code},
    )
    assert created_branch.status_code == 201
    branch_id = created_branch.json()["id"]

    renamed_branch = client.patch(
        f"/api/admin/branches/{branch_id}",
        headers=headers,
        json={"name": f"Renamed Branch {code}"},
    )
    assert renamed_branch.status_code == 200
    assert renamed_branch.json()["name"] == f"Renamed Branch {code}"

    semester_id = make_semester(8)
    subject_code = unique_subject_code()
    created_subject = client.post(
        "/api/admin/subjects",
        headers=headers,
        json={
            "name": "Editable Subject",
            "code": subject_code,
            "branch_id": branch_id,
            "semester_id": semester_id,
        },
    )
    assert created_subject.status_code == 201
    subject_id = created_subject.json()["id"]

    renamed_subject = client.patch(
        f"/api/admin/subjects/{subject_id}",
        headers=headers,
        json={"name": "Renamed Subject"},
    )
    assert renamed_subject.status_code == 200
    assert renamed_subject.json()["name"] == "Renamed Subject"

    assert (
        client.delete(
            f"/api/admin/subjects/{subject_id}", headers=headers
        ).status_code
        == 204
    )
    assert (
        client.delete(
            f"/api/admin/branches/{branch_id}", headers=headers
        ).status_code
        == 204
    )
    assert client.get(f"/api/branches/{branch_id}").status_code == 404
