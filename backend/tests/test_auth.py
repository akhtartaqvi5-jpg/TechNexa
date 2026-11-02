"""Phase 3 authentication, token, and authorization tests."""

from datetime import timedelta
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.database.connection import SessionLocal
from app.models import User

PASSWORD = "TechNexa123"


def unique_email(prefix: str = "student") -> str:
    return f"{prefix}-{uuid4().hex}@example.com"


def register(client, *, email: str | None = None, password: str = PASSWORD):
    email = email or unique_email()
    response = client.post(
        "/api/auth/register",
        json={"name": "Test Student", "email": email, "password": password},
    )
    return response, email


def login(client, email: str, password: str = PASSWORD):
    return client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )


def auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def create_admin(email: str, password: str = PASSWORD) -> int:
    with SessionLocal() as db:
        admin = User(
            name="Test Admin",
            email=email,
            password_hash=hash_password(password),
            role="admin",
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)
        return admin.id


@pytest.fixture
def student(client):
    raw_email = f"Student-{uuid4().hex}@Example.com"
    response, _ = register(client, email=raw_email)
    assert response.status_code == 201
    return {
        "email": raw_email.lower(),
        "password": PASSWORD,
        "profile": response.json(),
    }


@pytest.fixture
def student_token(client, student):
    response = login(client, student["email"])
    assert response.status_code == 200
    return response.json()["access_token"]


def test_register_creates_student_with_hashed_password(client, student):
    profile = student["profile"]

    assert set(profile) == {"id", "name", "email", "role", "created_at"}
    assert profile["role"] == "student"
    assert profile["email"] == student["email"]
    assert "password" not in profile
    assert "password_hash" not in profile

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == student["email"]))

    assert user is not None
    assert user.role == "student"
    assert user.password_hash != PASSWORD
    assert user.password_hash.startswith("$argon2id$")
    assert verify_password(PASSWORD, user.password_hash) is True


def test_register_rejects_duplicate_email_case_insensitively(client):
    response, email = register(client, email=f"Duplicate-{uuid4().hex}@Example.com")
    assert response.status_code == 201

    duplicate = client.post(
        "/api/auth/register",
        json={
            "name": "Another Student",
            "email": email.lower(),
            "password": PASSWORD,
        },
    )

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "An account with this email already exists."

    with SessionLocal() as db:
        count = len(db.scalars(select(User).where(User.email == email.lower())).all())
    assert count == 1


def test_public_registration_cannot_create_an_admin(client):
    email = unique_email("role-attempt")

    response = client.post(
        "/api/auth/register",
        json={
            "name": "Sneaky Student",
            "email": email,
            "password": PASSWORD,
            "role": "admin",
        },
    )

    assert response.status_code == 422

    with SessionLocal() as db:
        assert db.scalar(select(User).where(User.email == email)) is None


def test_validation_errors_do_not_echo_the_password(client):
    raw_password = "Ab1"

    response = client.post(
        "/api/auth/register",
        json={
            "name": "Test Student",
            "email": unique_email("validation"),
            "password": raw_password,
        },
    )

    assert response.status_code == 422
    assert raw_password not in response.text


def test_login_returns_access_token_and_safe_profile(client, student):
    response = login(client, student["email"])

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == settings.access_token_expire_minutes * 60
    assert body["access_token"]
    assert body["user"]["email"] == student["email"]
    assert body["user"]["role"] == "student"
    assert "password_hash" not in body["user"]


def test_login_uses_generic_error_for_wrong_password_and_unknown_email(client, student):
    wrong_password = login(client, student["email"], "WrongPassword123")
    unknown_email = login(client, unique_email("missing"), "WrongPassword123")

    assert wrong_password.status_code == 401
    assert unknown_email.status_code == 401
    assert wrong_password.json()["detail"] == "Invalid email or password."
    assert unknown_email.json()["detail"] == "Invalid email or password."
    assert "access_token" not in wrong_password.json()
    assert "access_token" not in unknown_email.json()


def test_me_requires_authentication(client):
    response = client.get("/api/auth/me")

    assert response.status_code == 401
    assert response.json()["detail"] == "Authentication required."


def test_me_rejects_invalid_token(client):
    response = client.get("/api/auth/me", headers=auth_header("not-a-real-token"))

    assert response.status_code == 401


def test_me_rejects_expired_token(client, student):
    expired_token, expires_in = create_access_token(
        subject=str(student["profile"]["id"]),
        role="student",
        expires_delta=timedelta(seconds=-5),
    )

    response = client.get("/api/auth/me", headers=auth_header(expired_token))

    assert expires_in == 0
    assert response.status_code == 401


def test_me_returns_current_user(client, student, student_token):
    response = client.get("/api/auth/me", headers=auth_header(student_token))

    assert response.status_code == 200
    assert response.json()["id"] == student["profile"]["id"]
    assert response.json()["email"] == student["email"]
    assert "password_hash" not in response.json()


def test_student_cannot_access_admin_endpoint(client, student_token):
    response = client.get("/api/admin/status", headers=auth_header(student_token))

    assert response.status_code == 403
    assert response.json()["detail"] == "Admin access required."


def test_admin_can_access_admin_endpoint(client):
    email = unique_email("admin")
    create_admin(email)

    login_response = login(client, email)
    assert login_response.status_code == 200

    response = client.get(
        "/api/admin/status",
        headers=auth_header(login_response.json()["access_token"]),
    )

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "message": "Admin access granted."}


def test_logout_returns_no_content(client):
    response = client.post("/api/auth/logout")

    assert response.status_code == 204
    assert response.content == b""
