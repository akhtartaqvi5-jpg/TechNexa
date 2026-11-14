"""First-run provisioning for a full (non-demo) deployment.

Free Render web services have no interactive Shell, so the academic catalogue
and the first administrator account are created from environment variables on
startup instead of by running the interactive scripts. Every step is
idempotent: a warm restart or a second deploy changes nothing.
"""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models import Semester, User
from app.schemas.auth import RegisterRequest
from scripts.seed_catalogue import CatalogueSeedError, seed_catalogue

logger = logging.getLogger(__name__)

DEFAULT_CATALOGUE_FILE = settings.demo_data_dir / "catalogue.json"


@dataclass
class ProvisioningResult:
    """Summary of one startup provisioning run."""

    semesters_created: list[int] = field(default_factory=list)
    branches_created: list[str] = field(default_factory=list)
    subjects_created: list[str] = field(default_factory=list)
    admin_created: str | None = None
    admin_skipped: str | None = None

    def summary(self) -> str:
        return (
            f"semesters={len(self.semesters_created)}, "
            f"branches={len(self.branches_created)}, "
            f"subjects={len(self.subjects_created)}, "
            f"admin={'created' if self.admin_created else 'unchanged'}"
        )


def ensure_semesters(
    session_factory: Callable[[], Session] = SessionLocal,
) -> list[int]:
    """Create any missing semester numbers 1-8 and return the new ones."""
    created: list[int] = []

    with session_factory() as db:
        existing = set(db.scalars(select(Semester.number)).all())
        for number in range(1, 9):
            if number not in existing:
                db.add(Semester(number=number))
                created.append(number)
        db.commit()

    return created


def _read_catalogue(path: Path) -> dict:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise RuntimeError(
            f"SEED_CATALOGUE is enabled but the seed file is missing: {path}"
        ) from exc
    except OSError as exc:
        raise RuntimeError(
            f"SEED_CATALOGUE is enabled but the seed file could not be read: {path}"
        ) from exc
    except json.JSONDecodeError as exc:
        raise RuntimeError(
            f"SEED_CATALOGUE file is not valid JSON: {path}"
        ) from exc

    if not isinstance(payload, dict):
        raise RuntimeError("SEED_CATALOGUE file must contain a JSON object.")

    return payload


def seed_catalogue_from_file(
    path: Path,
    session_factory: Callable[[], Session] = SessionLocal,
) -> tuple[list[str], list[str]]:
    """Seed branches and subjects and return the created codes."""
    try:
        result = seed_catalogue(
            _read_catalogue(path), session_factory=session_factory
        )
    except CatalogueSeedError as exc:
        raise RuntimeError(f"Catalogue seeding failed: {exc}") from exc

    return result.branches_created, result.subjects_created


def _validated_admin() -> RegisterRequest | None:
    """Validate ADMIN_* values, returning ``None`` when they are unset."""
    if not settings.admin_email or not settings.admin_password:
        return None

    try:
        return RegisterRequest(
            name=settings.admin_name,
            email=settings.admin_email,
            password=settings.admin_password,
        )
    except ValidationError as exc:
        raise RuntimeError(
            "ADMIN_EMAIL, ADMIN_PASSWORD, or ADMIN_NAME is invalid: "
            f"{exc.errors()}"
        ) from exc


def ensure_admin(
    session_factory: Callable[[], Session] = SessionLocal,
) -> tuple[str | None, str | None]:
    """Create (or promote) the configured administrator account.

    Returns ``(created_email, skipped_email)``. An existing account with the
    configured address is promoted to the admin role, because the operator
    named that address explicitly in the environment.
    """
    payload = _validated_admin()
    if payload is None:
        return None, None

    normalized_email = str(payload.email).strip().lower()

    with session_factory() as db:
        existing = db.scalar(select(User).where(User.email == normalized_email))

        if existing is not None:
            if existing.role == "admin":
                return None, normalized_email

            existing.role = "admin"
            db.commit()
            logger.warning(
                "Promoted existing account %s to admin because ADMIN_EMAIL "
                "names it.",
                normalized_email,
            )
            return normalized_email, None

        admin = User(
            name=payload.name,
            email=normalized_email,
            password_hash=hash_password(payload.password),
            role="admin",
        )
        db.add(admin)
        db.commit()

    return normalized_email, None


def provision_runtime(
    session_factory: Callable[[], Session] = SessionLocal,
) -> ProvisioningResult:
    """Run the configured first-run provisioning steps."""
    result = ProvisioningResult()

    if settings.seed_catalogue:
        result.semesters_created = ensure_semesters(
            session_factory=session_factory
        )
        catalogue_file = settings.seed_catalogue_file or DEFAULT_CATALOGUE_FILE
        (
            result.branches_created,
            result.subjects_created,
        ) = seed_catalogue_from_file(
            catalogue_file, session_factory=session_factory
        )

    if settings.admin_email:
        result.admin_created, result.admin_skipped = ensure_admin(
            session_factory=session_factory
        )

    return result
