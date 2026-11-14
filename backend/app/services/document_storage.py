"""Private document storage and upload validation.

Two backends are supported:

- ``local`` (default): physical files are written below ``settings.uploads_dir``
  using generated names. This is the disk-backed deployment mode.
- ``database``: the bytes are stored in the ``document_files`` table. This lets
  a free Render web service, which cannot attach a persistent disk, keep
  uploads across restarts and redeploys.

In both cases the original filename is metadata only and is never used as a
path component.
"""

from __future__ import annotations

import hashlib
import re
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from uuid import uuid4

from app.core.config import settings

PDF_MIME = "application/pdf"
JPEG_MIME = "image/jpeg"
PNG_MIME = "image/png"

MIME_BY_EXTENSION: dict[str, str] = {
    ".pdf": PDF_MIME,
    ".jpg": JPEG_MIME,
    ".jpeg": JPEG_MIME,
    ".png": PNG_MIME,
}

VISIBILITY_DIRECTORIES = {"shared", "private"}

_CONTROL_CHARACTERS = re.compile(r"[\x00-\x1f\x7f]")


class UploadValidationError(Exception):
    """A safe, user-facing upload validation failure."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class ValidatedUpload:
    original_filename: str
    extension: str
    mime_type: str
    size: int
    sha256_hash: str


def sanitize_original_filename(filename: str | None) -> str:
    """Validate a client filename without ever using it as a path."""
    if not filename:
        raise UploadValidationError("Please choose a file to upload.")

    cleaned = filename.strip()

    if not cleaned:
        raise UploadValidationError("Please choose a file to upload.")
    if len(cleaned) > 255:
        raise UploadValidationError("The filename is too long (maximum 255 characters).")
    if cleaned in {".", ".."}:
        raise UploadValidationError("That filename is not allowed.")
    if "/" in cleaned or "\\" in cleaned:
        raise UploadValidationError("Filenames cannot contain path separators.")
    if _CONTROL_CHARACTERS.search(cleaned):
        raise UploadValidationError("The filename contains invalid characters.")

    return cleaned


def _normalize_content_type(content_type: str | None) -> str:
    return (content_type or "").split(";", 1)[0].strip().lower()


def _validate_pdf(data: bytes) -> None:
    if not data.startswith(b"%PDF-"):
        raise UploadValidationError("The PDF file is invalid or corrupted.")
    if b"%%EOF" not in data[-2048:]:
        raise UploadValidationError("The PDF file is incomplete or corrupted.")


def _validate_jpeg(data: bytes) -> None:
    if not data.startswith(b"\xff\xd8\xff"):
        raise UploadValidationError("The JPEG image is invalid or corrupted.")
    if b"\xff\xd9" not in data[-64:]:
        raise UploadValidationError("The JPEG image is incomplete or corrupted.")


def _validate_png(data: bytes) -> None:
    if not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise UploadValidationError("The PNG image is invalid or corrupted.")
    if b"IEND" not in data[-64:]:
        raise UploadValidationError("The PNG image is incomplete or corrupted.")


def validate_upload(
    data: bytes,
    original_filename: str | None,
    content_type: str | None,
) -> ValidatedUpload:
    """Validate extension, MIME type, size, and basic file integrity."""
    cleaned_name = sanitize_original_filename(original_filename)
    extension = Path(cleaned_name).suffix.lower()
    expected_mime = MIME_BY_EXTENSION.get(extension)

    if expected_mime is None:
        raise UploadValidationError(
            "Unsupported file type. Upload a PDF, JPG, JPEG, or PNG file."
        )

    supplied_mime = _normalize_content_type(content_type)
    if supplied_mime != expected_mime:
        raise UploadValidationError(
            "The file type does not match its extension. Upload a valid PDF, "
            "JPG, JPEG, or PNG file."
        )

    if not data:
        raise UploadValidationError("The uploaded file is empty.")

    max_size = settings.max_upload_size_bytes
    if len(data) > max_size:
        limit_mb = max_size // (1024 * 1024)
        raise UploadValidationError(
            f"The file is too large. The maximum upload size is {limit_mb} MB.",
            status_code=413,
        )

    if extension == ".pdf":
        _validate_pdf(data)
    elif extension in {".jpg", ".jpeg"}:
        _validate_jpeg(data)
    else:
        _validate_png(data)

    return ValidatedUpload(
        original_filename=cleaned_name,
        extension=extension,
        mime_type=expected_mime,
        size=len(data),
        sha256_hash=hashlib.sha256(data).hexdigest(),
    )


def _uses_database_backend() -> bool:
    """Return whether uploads are stored in the database."""
    return settings.storage_backend == "database"


def _upload_root() -> Path:
    return settings.uploads_dir.resolve()


def _safe_relative_path(relative_path: str | None) -> str:
    """Validate a generated storage key and reject traversal attempts."""
    if not relative_path:
        raise FileNotFoundError("No file is associated with this document.")

    candidate = Path(relative_path)
    if candidate.is_absolute() or ".." in candidate.parts:
        raise FileNotFoundError("Document file is unavailable.")

    return candidate.as_posix()


def ensure_uploads_dir() -> Path:
    """Create the private upload root and return it.

    Startup calls this so an empty uploads tree is a valid state for backups
    and for demo seeding. A path that exists as a file is a configuration
    error, not something to work around silently. With the database backend
    there is no local tree to create.
    """
    root = _upload_root()

    if _uses_database_backend():
        return root

    if root.exists() and not root.is_dir():
        raise RuntimeError(f"UPLOADS_DIR is not a directory: {root}")

    root.mkdir(parents=True, exist_ok=True)
    return root


def build_storage_path(visibility: str, extension: str) -> str:
    """Return a generated path relative to the private upload root."""
    if visibility not in VISIBILITY_DIRECTORIES:
        raise UploadValidationError("Invalid document visibility.")
    if extension not in MIME_BY_EXTENSION:
        raise UploadValidationError("Unsupported file type.")

    return f"{visibility}/{uuid4().hex}{extension}"


def _database_session():
    """Create a short-lived session for a storage operation."""
    from app.database.connection import SessionLocal

    return SessionLocal()


def _store_in_database(relative_path: str, data: bytes) -> None:
    """Insert one file row, mirroring the local backend's exclusive create."""
    from sqlalchemy import select

    from app.models import DocumentFile

    with _database_session() as db:
        existing = db.scalar(
            select(DocumentFile.id).where(
                DocumentFile.storage_path == relative_path
            )
        )
        if existing is not None:
            raise FileExistsError(f"Storage key already exists: {relative_path}")

        db.add(
            DocumentFile(
                storage_path=relative_path,
                content=data,
                size=len(data),
                sha256_hash=hashlib.sha256(data).hexdigest(),
            )
        )
        db.commit()


def store_upload(relative_path: str, data: bytes) -> str:
    """Store bytes under a generated key and return that key."""
    key = _safe_relative_path(relative_path)

    if _uses_database_backend():
        _store_in_database(key, data)
        return key

    root = _upload_root()
    target = (root / key).resolve()

    if not target.is_relative_to(root):
        raise UploadValidationError("Invalid storage path.")

    target.parent.mkdir(parents=True, exist_ok=True)

    with target.open("xb") as handle:
        handle.write(data)

    return key


def read_stored_file(relative_path: str | None) -> bytes:
    """Return the stored bytes for a document from either backend."""
    key = _safe_relative_path(relative_path)

    if _uses_database_backend():
        from sqlalchemy import select

        from app.models import DocumentFile

        with _database_session() as db:
            content = db.scalar(
                select(DocumentFile.content).where(
                    DocumentFile.storage_path == key
                )
            )

        if content is None:
            raise FileNotFoundError("Document file is unavailable.")

        return bytes(content)

    return resolve_stored_file(key).read_bytes()


def resolve_stored_file(relative_path: str | None) -> Path:
    """Resolve an existing local file and reject traversal attempts.

    Only the ``local`` backend has filesystem paths. Callers that must work
    with both backends use :func:`read_stored_file` or
    :func:`stored_file_path`.
    """
    key = _safe_relative_path(relative_path)

    if _uses_database_backend():
        raise RuntimeError(
            "resolve_stored_file() is unavailable with STORAGE_BACKEND=database; "
            "use read_stored_file() or stored_file_path()."
        )

    root = _upload_root()
    target = (root / key).resolve()

    if not target.is_relative_to(root):
        raise FileNotFoundError("Document file is unavailable.")
    if not target.is_file():
        raise FileNotFoundError("Document file is unavailable.")

    return target


@contextmanager
def stored_file_path(relative_path: str | None) -> Iterator[Path]:
    """Yield a readable path for a document, materialising database bytes.

    The temporary file exists only for the duration of the ``with`` block and
    is always removed afterwards.
    """
    if not _uses_database_backend():
        yield resolve_stored_file(relative_path)
        return

    data = read_stored_file(relative_path)
    suffix = Path(_safe_relative_path(relative_path)).suffix or ".bin"
    handle = tempfile.NamedTemporaryFile(suffix=suffix, delete=False)
    temporary_path = Path(handle.name)

    try:
        with handle:
            handle.write(data)
        yield temporary_path
    finally:
        temporary_path.unlink(missing_ok=True)


def delete_stored_file(relative_path: str | None) -> None:
    """Best-effort removal of a stored file; never escapes the upload root."""
    if not relative_path:
        return

    try:
        key = _safe_relative_path(relative_path)
    except FileNotFoundError:
        return

    if _uses_database_backend():
        from sqlalchemy import delete
        from sqlalchemy.exc import SQLAlchemyError

        from app.models import DocumentFile

        try:
            with _database_session() as db:
                db.execute(
                    delete(DocumentFile).where(DocumentFile.storage_path == key)
                )
                db.commit()
        except SQLAlchemyError:
            # The database remains the source of truth; a stale row is harmless.
            pass
        return

    root = _upload_root()
    target = (root / key).resolve()
    if not target.is_relative_to(root):
        return

    try:
        target.unlink(missing_ok=True)
    except OSError:
        # The database remains the source of truth; a stale file is harmless.
        pass
