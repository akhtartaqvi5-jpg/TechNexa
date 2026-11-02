"""Password hashing and JWT token helpers."""

from datetime import datetime, timedelta, timezone
from uuid import uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import settings

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_TYPE = "access"

# Argon2id with the library's secure defaults (memory-hard).
password_hasher = PasswordHasher()

# Used to keep login timing similar when an email does not exist. This is a
# hash of a fixed dummy value, never a real account password.
DUMMY_PASSWORD_HASH = password_hasher.hash("technexa-dummy-password")


def hash_password(password: str) -> str:
    """Hash a plain-text password with Argon2id."""
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Return True when the password matches the stored Argon2 hash."""
    try:
        return password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def create_access_token(
    subject: str,
    role: str,
    expires_delta: timedelta | None = None,
) -> tuple[str, int]:
    """Create a signed access token and return it with its lifetime in seconds."""
    now = datetime.now(timezone.utc)
    expires_at = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.access_token_expire_minutes)
    )

    payload = {
        "sub": subject,
        "role": role,
        "type": ACCESS_TOKEN_TYPE,
        "iat": now,
        "exp": expires_at,
        "jti": uuid4().hex,
    }

    token = jwt.encode(payload, settings.jwt_secret_key, algorithm=JWT_ALGORITHM)
    expires_in = max(0, int((expires_at - now).total_seconds()))
    return token, expires_in


def decode_access_token(token: str) -> dict:
    """Validate a token's signature, expiry, and required claims.

    Raises ``jwt.InvalidTokenError`` (or a subclass) when the token is invalid.
    """
    payload = jwt.decode(
        token,
        settings.jwt_secret_key,
        algorithms=[JWT_ALGORITHM],
        options={"require": ["exp", "iat", "sub"]},
    )

    if payload.get("type") != ACCESS_TOKEN_TYPE:
        raise jwt.InvalidTokenError("Unexpected token type")

    return payload
