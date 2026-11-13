"""Image-baked sample content for the read-only Render demonstration.

Demo mode never relies on persistent storage. On every start the disposable
SQLite database and uploads directory are rebuilt from ``backend/demo_data``,
which is part of the container image. The seed is idempotent, so a warm restart
against the same ephemeral filesystem does not duplicate anything.
"""

from __future__ import annotations

import json
import logging
import secrets
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password
from app.database.base import utc_now
from app.database.connection import SessionLocal
from app.models import Branch, Document, Semester, Subject, User
from app.services.document_storage import (
    MIME_BY_EXTENSION,
    UploadValidationError,
    ensure_uploads_dir,
    store_upload,
    validate_upload,
)
from scripts.seed_catalogue import CatalogueSeedError, seed_catalogue

logger = logging.getLogger(__name__)

DEMO_OWNER_EMAIL = "demo-content-owner@technexa.invalid"
DEMO_OWNER_NAME = "Demo content (system placeholder)"
DEMO_DOCUMENT_TYPE = "pyq"
DEMO_VISIBILITY = "shared"
DEMO_STATUS = "approved"
DEMO_FILE_PREFIX = "demo-"


class DemoSeedError(RuntimeError):
    """Raised when the demo bundle is missing, invalid, or unsafe to apply."""


@dataclass
class DemoSeedResult:
    """Summary of one demo seed run."""

    branches_created: list[str] = field(default_factory=list)
    subjects_created: list[str] = field(default_factory=list)
    documents_created: list[str] = field(default_factory=list)
    documents_skipped: list[str] = field(default_factory=list)

    def summary(self) -> str:
        return (
            f"branches={len(self.branches_created)}, "
            f"subjects={len(self.subjects_created)}, "
            f"documents={len(self.documents_created)}, "
            f"skipped={len(self.documents_skipped)}"
        )


def _sqlite_path(database_url: str) -> Path | None:
    """Return the on-disk SQLite path, or ``None`` for other databases."""
    try:
        url = make_url(database_url)
    except Exception:
        return None

    if not url.drivername.startswith("sqlite"):
        return None
    if not url.database or url.database == ":memory:":
        return None

    return Path(url.database)


def prepare_demo_runtime() -> None:
    """Create the disposable directories that demo mode writes to."""
    if not settings.demo_mode:
        raise RuntimeError("prepare_demo_runtime() requires DEMO_MODE=true.")

    database_path = _sqlite_path(settings.database_url)
    if database_path is not None:
        database_path.parent.mkdir(parents=True, exist_ok=True)

    ensure_uploads_dir()


def _read_json(path: Path, label: str) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as exc:
        raise DemoSeedError(f"The demo {label} file is missing: {path}") from exc
    except OSError as exc:
        raise DemoSeedError(
            f"The demo {label} file could not be read: {path}"
        ) from exc
    except json.JSONDecodeError as exc:
        raise DemoSeedError(
            f"The demo {label} file is not valid JSON: {path}"
        ) from exc

    if not isinstance(payload, dict):
        raise DemoSeedError(f"The demo {label} file must contain a JSON object.")

    return payload


def _ensure_semesters(db: Session) -> None:
    existing = set(db.scalars(select(Semester.number)).all())
    for number in range(1, 9):
        if number not in existing:
            db.add(Semester(number=number))
    db.commit()


def _ensure_demo_owner(db: Session) -> User:
    """Return the internal content owner used by the non-nullable foreign key.

    This is not a usable account: login and registration are disabled in demo
    mode, the password hash is random and never disclosed, and the account has
    no administrator role.
    """
    owner = db.scalar(select(User).where(User.email == DEMO_OWNER_EMAIL))
    if owner is not None:
        return owner

    owner = User(
        name=DEMO_OWNER_NAME,
        email=DEMO_OWNER_EMAIL,
        password_hash=hash_password(secrets.token_urlsafe(48)),
        role="student",
    )
    db.add(owner)
    db.commit()
    db.refresh(owner)
    return owner


def _document_entries(payload: dict[str, Any]) -> list[dict[str, Any]]:
    entries = payload.get("documents")
    if not isinstance(entries, list) or not entries:
        raise DemoSeedError('"documents" must be a non-empty JSON list.')

    required = (
        "title",
        "file",
        "branch_code",
        "subject_code",
        "semester",
        "exam_year",
    )

    for index, entry in enumerate(entries):
        if not isinstance(entry, dict):
            raise DemoSeedError(f"documents[{index}] must be a JSON object.")
        for key in required:
            if key not in entry:
                raise DemoSeedError(
                    f'documents[{index}] is missing the "{key}" field.'
                )

    return entries


def _subject_for(db: Session, entry: dict[str, Any], index: int) -> Subject:
    branch_code = str(entry["branch_code"]).strip().upper()
    subject_code = str(entry["subject_code"]).strip().upper()
    semester_number = entry["semester"]

    if not branch_code or not subject_code:
        raise DemoSeedError(
            f"documents[{index}] must include branch_code and subject_code."
        )
    if not isinstance(semester_number, int) or isinstance(semester_number, bool):
        raise DemoSeedError(
            f'documents[{index}] must include an integer "semester".'
        )

    subject = db.scalar(
        select(Subject)
        .join(Subject.branch)
        .join(Subject.semester)
        .where(
            Branch.code == branch_code,
            Subject.code == subject_code,
            Semester.number == semester_number,
        )
    )

    if subject is None:
        raise DemoSeedError(
            f"documents[{index}] references unknown subject "
            f"{branch_code}:{subject_code} in semester {semester_number}."
        )

    return subject


def _validated_file(
    files_dir: Path,
    entry: dict[str, Any],
    index: int,
):
    raw_name = str(entry["file"]).strip()
    if not raw_name:
        raise DemoSeedError(f'documents[{index}] has an empty "file" value.')

    source = (files_dir / raw_name).resolve()
    if not source.is_relative_to(files_dir.resolve()):
        raise DemoSeedError(
            f"documents[{index}] file must stay inside the demo bundle."
        )
    if not source.is_file():
        raise DemoSeedError(f"The demo file is missing: {source}")

    extension = source.suffix.lower()
    mime_type = MIME_BY_EXTENSION.get(extension)
    if mime_type is None:
        raise DemoSeedError(
            f"documents[{index}] uses an unsupported file type: {source.name}"
        )

    try:
        data = source.read_bytes()
        validated = validate_upload(data, source.name, mime_type)
    except OSError as exc:
        raise DemoSeedError(f"The demo file could not be read: {source}") from exc
    except UploadValidationError as exc:
        raise DemoSeedError(
            f"documents[{index}] is not a valid sample file: {exc.message}"
        ) from exc

    return validated, data


def _validated_metadata(entry: dict[str, Any], index: int) -> tuple[str, int]:
    title = str(entry["title"]).strip()
    if len(title) < 2 or len(title) > 255:
        raise DemoSeedError(
            f"documents[{index}] title must be between 2 and 255 characters."
        )

    exam_year = entry["exam_year"]
    if not isinstance(exam_year, int) or isinstance(exam_year, bool):
        raise DemoSeedError(f'documents[{index}] must include an integer "exam_year".')
    if not 1900 <= exam_year <= 2100:
        raise DemoSeedError(
            f"documents[{index}] exam_year must be between 1900 and 2100."
        )

    return title, exam_year


def seed_demo_data(bundle_dir: Path | None = None) -> DemoSeedResult:
    """Seed the sample catalogue and PYQs, or fail loudly.

    Refuses to run unless demo mode is enabled and the target database contains
    no non-demo documents, so a real deployment can never be contaminated.
    """
    if not settings.demo_mode:
        raise DemoSeedError("Demo data can only be seeded when DEMO_MODE=true.")

    bundle = (bundle_dir or settings.demo_data_dir).resolve()
    catalogue_payload = _read_json(bundle / "catalogue.json", "catalogue")
    documents_payload = _read_json(bundle / "documents.json", "documents")
    files_dir = (bundle / "files").resolve()

    if not files_dir.is_dir():
        raise DemoSeedError(f"The demo files directory is missing: {files_dir}")

    entries = _document_entries(documents_payload)
    result = DemoSeedResult()

    with SessionLocal() as db:
        real_documents = (
            db.scalar(
                select(func.count(Document.id)).where(Document.is_demo.is_(False))
            )
            or 0
        )
        if real_documents:
            raise DemoSeedError(
                "Refusing to seed demo data into a database that already "
                f"contains {real_documents} non-demo document(s)."
            )

        _ensure_semesters(db)

    try:
        catalogue_result = seed_catalogue(
            catalogue_payload,
            session_factory=SessionLocal,
        )
    except CatalogueSeedError as exc:
        raise DemoSeedError(f"The demo catalogue is invalid: {exc}") from exc
    except SQLAlchemyError as exc:
        raise DemoSeedError("The demo catalogue could not be seeded.") from exc

    result.branches_created = list(catalogue_result.branches_created)
    result.subjects_created = list(catalogue_result.subjects_created)

    with SessionLocal() as db:
        owner = _ensure_demo_owner(db)

        for index, entry in enumerate(entries):
            title, exam_year = _validated_metadata(entry, index)
            validated, data = _validated_file(files_dir, entry, index)
            subject = _subject_for(db, entry, index)

            existing = db.scalar(
                select(Document.id).where(
                    Document.is_demo.is_(True),
                    Document.sha256_hash == validated.sha256_hash,
                )
            )
            if existing is not None:
                result.documents_skipped.append(validated.original_filename)
                continue

            relative_path = (
                f"{DEMO_VISIBILITY}/{DEMO_FILE_PREFIX}"
                f"{validated.sha256_hash[:16]}{validated.extension}"
            )
            target = settings.uploads_dir.resolve() / relative_path
            if not target.is_file():
                try:
                    store_upload(relative_path, data)
                except OSError as exc:
                    raise DemoSeedError(
                        f"The demo file could not be stored: {relative_path}"
                    ) from exc

            db.add(
                Document(
                    title=title,
                    document_type=DEMO_DOCUMENT_TYPE,
                    visibility=DEMO_VISIBILITY,
                    status=DEMO_STATUS,
                    is_demo=True,
                    file_path=relative_path,
                    original_filename=validated.original_filename,
                    mime_type=validated.mime_type,
                    file_size=validated.size,
                    sha256_hash=validated.sha256_hash,
                    description=(
                        str(entry.get("description") or "").strip() or None
                    ),
                    unit=str(entry.get("unit") or "").strip() or None,
                    owner_id=owner.id,
                    subject_id=subject.id,
                    exam_year=exam_year,
                    approved_at=utc_now(),
                )
            )
            result.documents_created.append(validated.original_filename)

        try:
            db.commit()
        except SQLAlchemyError as exc:
            raise DemoSeedError("The demo documents could not be saved.") from exc

    logger.info("Demo data ready: %s", result.summary())
    return result
