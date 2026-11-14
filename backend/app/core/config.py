"""Application configuration.

Values come from environment variables where it matters. Secrets are never
hardcoded: JWT settings are read from backend/.env (or the process
environment), and production startup fails if the secret is missing or weak.
"""

import logging
import os
import secrets
import tempfile
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv
from sqlalchemy.engine import make_url

logger = logging.getLogger(__name__)

# backend/ — two levels above app/core/config.py
BACKEND_DIR = Path(__file__).resolve().parents[2]

# Load backend/.env when it exists. Existing environment variables win.
load_dotenv(BACKEND_DIR / ".env")

APP_ENV = os.getenv("APP_ENV", "development").strip().lower()

DATA_DIR = BACKEND_DIR / "data"
DEFAULT_DATABASE_URL = f"sqlite:///{(DATA_DIR / 'technexa.db').as_posix()}"
DEFAULT_UPLOADS_DIR = (BACKEND_DIR / "uploads").resolve()
DEMO_DATA_DIR = BACKEND_DIR / "demo_data"

# Where uploaded files live. ``local`` writes to UPLOADS_DIR (the default and
# the only option on a disk-backed deployment). ``database`` stores the bytes
# in Postgres, which lets a free Render web service (no persistent disk) keep
# uploads across restarts and redeploys.
STORAGE_BACKENDS = ("local", "database")

# Demo mode may write only to disposable storage. On Linux (including Render)
# this is /tmp; the platform temporary directory is also accepted so the same
# invariant is testable on Windows and macOS. The normal development database
# and uploads directory are never allowed.
DEMO_STORAGE_ROOTS = tuple(
    dict.fromkeys(
        (
            Path("/tmp").resolve(),
            Path(tempfile.gettempdir()).resolve(),
        )
    )
)

MIN_SECRET_LENGTH = 32
INSECURE_SECRETS = {
    "change-me",
    "changeme",
    "secret",
    "test-secret",
    "technexa-secret",
    "your-secret-key",
}

# Local Vite development origins. Production deployments must provide their
# frontend origin explicitly through CORS_ORIGINS.
DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)


def _load_jwt_secret() -> str:
    """Read and validate the JWT signing secret.

    Development falls back to a random, process-local secret so the project
    still runs after a fresh clone. Production must provide a real secret.
    """
    secret = os.getenv("JWT_SECRET_KEY", "").strip()

    if not secret:
        if APP_ENV == "production":
            raise RuntimeError(
                "JWT_SECRET_KEY must be set when APP_ENV=production. "
                "Add a random secret to backend/.env."
            )
        logger.warning(
            "JWT_SECRET_KEY is not set; using an ephemeral development secret. "
            "Set it in backend/.env to keep sessions valid across restarts."
        )
        return secrets.token_urlsafe(48)

    if len(secret) < MIN_SECRET_LENGTH or secret.lower() in INSECURE_SECRETS:
        raise RuntimeError(
            "JWT_SECRET_KEY is insecure. Use a random value of at least "
            f"{MIN_SECRET_LENGTH} characters (for example: "
            'python -c "import secrets; print(secrets.token_urlsafe(48))").'
        )

    return secret


def _load_token_expiry_minutes() -> int:
    """Read the access-token lifetime in minutes (default: 60)."""
    raw_value = os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")

    try:
        minutes = int(raw_value)
    except ValueError as exc:
        raise RuntimeError("ACCESS_TOKEN_EXPIRE_MINUTES must be an integer.") from exc

    if not 5 <= minutes <= 1440:
        raise RuntimeError(
            "ACCESS_TOKEN_EXPIRE_MINUTES must be between 5 and 1440 minutes."
        )

    return minutes


def _load_max_upload_size_bytes() -> int:
    """Read the maximum accepted upload size (default: 10 MiB)."""
    raw_value = os.getenv("MAX_UPLOAD_SIZE_MB", "10")

    try:
        megabytes = int(raw_value)
    except ValueError as exc:
        raise RuntimeError("MAX_UPLOAD_SIZE_MB must be an integer.") from exc

    if not 1 <= megabytes <= 100:
        raise RuntimeError("MAX_UPLOAD_SIZE_MB must be between 1 and 100.")

    return megabytes * 1024 * 1024


def _load_uploads_dir() -> Path:
    """Return the private upload root, outside any public static directory."""
    raw_value = os.getenv("UPLOADS_DIR", "").strip()
    if raw_value:
        return Path(raw_value).expanduser().resolve()
    return DEFAULT_UPLOADS_DIR


def _load_database_url() -> str:
    """Read DATABASE_URL and normalise hosted-Postgres spellings.

    Render, Neon, and Supabase all hand out ``postgres://`` or
    ``postgresql://`` URLs. SQLAlchemy needs the explicit psycopg (v3) driver
    name, so the scheme is rewritten here instead of asking the operator to
    edit the provider's connection string by hand.
    """
    raw_value = os.getenv("DATABASE_URL", "").strip()
    if not raw_value:
        return DEFAULT_DATABASE_URL

    if raw_value.startswith("postgres://"):
        raw_value = "postgresql://" + raw_value[len("postgres://") :]

    if raw_value.startswith("postgresql://"):
        raw_value = "postgresql+psycopg://" + raw_value[len("postgresql://") :]

    return raw_value


def _load_storage_backend() -> str:
    """Return where uploaded files are stored: ``local`` or ``database``."""
    raw_value = os.getenv("STORAGE_BACKEND", "local").strip().lower()
    if raw_value not in STORAGE_BACKENDS:
        raise RuntimeError(
            "STORAGE_BACKEND must be 'local' or 'database'."
        )
    return raw_value


def _load_optional_env(name: str) -> str | None:
    """Return a trimmed environment value, or ``None`` when it is empty."""
    value = os.getenv(name, "").strip()
    return value or None


def _load_seed_catalogue_file() -> Path | None:
    """Return an optional JSON catalogue used for first-run seeding."""
    raw_value = os.getenv("SEED_CATALOGUE_FILE", "").strip()
    if not raw_value:
        return None
    return Path(raw_value).expanduser().resolve()


def _load_demo_mode() -> bool:
    """Return whether the read-only demonstration mode is enabled.

    The default is ``False``. Demo mode can only be enabled by explicitly
    setting ``DEMO_MODE=true``; a normal configuration never turns it on.
    """
    return _load_bool_env("DEMO_MODE", False)


def _load_demo_data_dir() -> Path:
    """Return the directory that contains the image-baked demo bundle."""
    raw_value = os.getenv("DEMO_DATA_DIR", "").strip()
    if raw_value:
        return Path(raw_value).expanduser().resolve()
    return DEMO_DATA_DIR


def _demo_storage_root_label() -> str:
    """Return a human-readable list of accepted disposable roots."""
    return ", ".join(str(root) for root in DEMO_STORAGE_ROOTS)


def _is_disposable_demo_path(path: Path) -> bool:
    """Return whether ``path`` resolves inside an accepted disposable root."""
    resolved = path.expanduser().resolve()
    return any(resolved.is_relative_to(root) for root in DEMO_STORAGE_ROOTS)


def _demo_database_path(database_url: str) -> Path:
    """Return the on-disk SQLite path, rejecting anything else."""
    try:
        url = make_url(database_url)
    except Exception as exc:
        raise RuntimeError(
            "DEMO_MODE requires a valid SQLite DATABASE_URL."
        ) from exc

    if url.drivername != "sqlite" and not url.drivername.startswith("sqlite+"):
        raise RuntimeError(
            "DEMO_MODE requires SQLite for its disposable database. "
            "Use a path such as sqlite:////tmp/technexa-demo.db."
        )

    if not url.database or url.database == ":memory:":
        raise RuntimeError(
            "DEMO_MODE requires an on-disk SQLite DATABASE_URL under the "
            f"disposable demo storage root ({_demo_storage_root_label()})."
        )

    return Path(url.database)


def _validate_demo_settings(database_url: str, uploads_dir: Path) -> None:
    """Reject demo mode unless it is pointed at disposable SQLite storage.

    Demo mode recreates its data on every start. Requiring an explicit SQLite
    database and upload directory under the disposable demo root prevents it
    from being switched on against the normal development data by mistake.
    """
    explicit_database_url = os.getenv("DATABASE_URL", "").strip()
    if not explicit_database_url or database_url == DEFAULT_DATABASE_URL:
        raise RuntimeError(
            "DEMO_MODE requires an explicit, non-default DATABASE_URL. "
            "Use a disposable path such as sqlite:////tmp/technexa-demo.db."
        )

    database_path = _demo_database_path(database_url)
    if not _is_disposable_demo_path(database_path):
        raise RuntimeError(
            "DEMO_MODE requires DATABASE_URL to resolve under the disposable "
            f"demo storage root ({_demo_storage_root_label()}). "
            "Use a path such as sqlite:////tmp/technexa-demo.db."
        )

    explicit_uploads_dir = os.getenv("UPLOADS_DIR", "").strip()
    if not explicit_uploads_dir or uploads_dir == DEFAULT_UPLOADS_DIR:
        raise RuntimeError(
            "DEMO_MODE requires an explicit, non-default UPLOADS_DIR. "
            "Use a disposable path such as /tmp/technexa-demo-uploads."
        )

    if not _is_disposable_demo_path(uploads_dir):
        raise RuntimeError(
            "DEMO_MODE requires UPLOADS_DIR to resolve under the disposable "
            f"demo storage root ({_demo_storage_root_label()}). "
            "Use a path such as /tmp/technexa-demo-uploads."
        )


def _validate_cors_origin(origin: str) -> str:
    """Validate and normalise one exact CORS origin.

    Only scheme, host, and optional port are accepted. Wildcards, credentials,
    paths, queries, and fragments are rejected so an environment variable
    cannot accidentally allow an arbitrary or credentialed wildcard origin.
    """
    if not origin or any(character.isspace() for character in origin):
        raise RuntimeError("CORS_ORIGINS contains an invalid origin.")

    if "*" in origin:
        raise RuntimeError(
            "CORS_ORIGINS must list exact origins; wildcard origins are not allowed."
        )

    try:
        parsed = urlsplit(origin)
        # Accessing port validates numeric ports and raises ValueError.
        port = parsed.port
    except ValueError as exc:
        raise RuntimeError("CORS_ORIGINS contains an invalid origin.") from exc

    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise RuntimeError(
            "CORS_ORIGINS entries must be absolute http or https origins."
        )
    if parsed.username or parsed.password:
        raise RuntimeError("CORS_ORIGINS entries must not include credentials.")
    if parsed.path not in {"", "/"} or parsed.query or parsed.fragment:
        raise RuntimeError(
            "CORS_ORIGINS entries must not include a path, query, or fragment."
        )

    host = parsed.hostname
    if ":" in host and not host.startswith("["):
        host = f"[{host}]"
    netloc = f"{host}:{port}" if port is not None else host
    return f"{parsed.scheme}://{netloc}"


def _load_cors_origins() -> tuple[str, ...]:
    """Read exact CORS origins from a comma-separated environment variable.

    Development keeps the local Vite defaults when the variable is unset.
    Production must set CORS_ORIGINS explicitly instead of silently falling
    back to localhost.
    """
    raw_value = os.getenv("CORS_ORIGINS", "").strip()

    if not raw_value:
        if APP_ENV == "production":
            raise RuntimeError(
                "CORS_ORIGINS must be set when APP_ENV=production. "
                "Provide a comma-separated list of exact frontend origins."
            )
        return DEFAULT_CORS_ORIGINS

    origins = [
        _validate_cors_origin(part.strip())
        for part in raw_value.split(",")
    ]
    # Preserve order while removing duplicates.
    return tuple(dict.fromkeys(origins))


def _load_bool_env(name: str, default: bool) -> bool:
    raw_value = os.getenv(name, "").strip().lower()
    if not raw_value:
        return default
    if raw_value in {"1", "true", "yes", "on"}:
        return True
    if raw_value in {"0", "false", "no", "off"}:
        return False
    raise RuntimeError(f"{name} must be true or false.")


def _load_int_env(
    name: str,
    default: int,
    minimum: int,
    maximum: int,
) -> int:
    raw_value = os.getenv(name, str(default)).strip()

    try:
        value = int(raw_value)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be an integer.") from exc

    if not minimum <= value <= maximum:
        raise RuntimeError(f"{name} must be between {minimum} and {maximum}.")
    return value


def _load_float_env(
    name: str,
    default: float,
    minimum: float,
    maximum: float,
) -> float:
    raw_value = os.getenv(name, str(default)).strip()

    try:
        value = float(raw_value)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be a number.") from exc

    if not minimum <= value <= maximum:
        raise RuntimeError(f"{name} must be between {minimum} and {maximum}.")
    return value


def _load_tesseract_cmd() -> str | None:
    """Resolve an explicit or common Windows Tesseract installation path."""
    raw_value = os.getenv("TESSERACT_CMD", "").strip()
    if raw_value:
        return str(Path(raw_value).expanduser())

    candidates = [
        Path(os.getenv("ProgramFiles", "C:/Program Files")) / "Tesseract-OCR" / "tesseract.exe",
        Path(os.getenv("ProgramFiles(x86)", "C:/Program Files (x86)")) / "Tesseract-OCR" / "tesseract.exe",
        Path(os.getenv("LOCALAPPDATA", "")) / "Programs" / "Tesseract-OCR" / "tesseract.exe",
    ]
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate)
    return None


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the TechNexa API."""

    app_name: str = "TechNexa API"
    app_version: str = "0.6.0"
    app_env: str = APP_ENV
    api_prefix: str = "/api"
    database_url: str = _load_database_url()
    cors_origins: tuple[str, ...] = _load_cors_origins()
    jwt_secret_key: str = _load_jwt_secret()
    access_token_expire_minutes: int = _load_token_expiry_minutes()
    max_upload_size_bytes: int = _load_max_upload_size_bytes()
    uploads_dir: Path = _load_uploads_dir()
    storage_backend: str = _load_storage_backend()
    demo_mode: bool = _load_demo_mode()
    demo_data_dir: Path = _load_demo_data_dir()
    # Full deployments have no Shell on the free plan, so the first run can
    # provision itself from environment variables instead.
    seed_catalogue: bool = _load_bool_env("SEED_CATALOGUE", False)
    seed_catalogue_file: Path | None = _load_seed_catalogue_file()
    admin_email: str | None = _load_optional_env("ADMIN_EMAIL")
    admin_password: str | None = _load_optional_env("ADMIN_PASSWORD")
    admin_name: str = os.getenv("ADMIN_NAME", "TechNexa Admin").strip() or "TechNexa Admin"
    # Demo mode is read-only: document processing is always disabled there.
    processing_enabled: bool = (
        _load_bool_env("PROCESSING_ENABLED", True) and not demo_mode
    )
    processing_workers: int = _load_int_env("PROCESSING_WORKERS", 1, 1, 4)
    processing_max_pages: int = _load_int_env("PROCESSING_MAX_PAGES", 100, 1, 500)
    processing_min_text_chars: int = _load_int_env(
        "PROCESSING_MIN_TEXT_CHARS", 20, 1, 1000
    )
    processing_ocr_dpi: int = _load_int_env("PROCESSING_OCR_DPI", 200, 100, 400)
    processing_ocr_min_confidence: float = _load_float_env(
        "PROCESSING_OCR_MIN_CONFIDENCE", 55.0, 0.0, 100.0
    )
    processing_ocr_timeout_seconds: int = _load_int_env(
        "PROCESSING_OCR_TIMEOUT_SECONDS", 60, 5, 600
    )
    processing_max_image_pixels: int = _load_int_env(
        "PROCESSING_MAX_IMAGE_PIXELS", 40_000_000, 1_000_000, 200_000_000
    )
    processing_max_image_dimension: int = _load_int_env(
        "PROCESSING_MAX_IMAGE_DIMENSION", 10_000, 500, 20_000
    )
    ocr_language: str = os.getenv("OCR_LANGUAGE", "eng").strip() or "eng"
    tesseract_cmd: str | None = _load_tesseract_cmd()

    def __post_init__(self) -> None:
        """Enforce cross-field invariants after all fields are loaded."""
        if (self.admin_email is None) != (self.admin_password is None):
            raise RuntimeError(
                "ADMIN_EMAIL and ADMIN_PASSWORD must be set together."
            )

        if self.admin_password is not None and len(self.admin_password) < 8:
            raise RuntimeError(
                "ADMIN_PASSWORD must be at least 8 characters long."
            )

        if not self.demo_mode:
            return

        # Processing is never available in the read-only demonstration.
        object.__setattr__(self, "processing_enabled", False)

        if self.storage_backend != "local":
            raise RuntimeError(
                "DEMO_MODE requires STORAGE_BACKEND=local because the demo "
                "rebuilds disposable files on every start."
            )

        _validate_demo_settings(self.database_url, self.uploads_dir)


settings = Settings()
