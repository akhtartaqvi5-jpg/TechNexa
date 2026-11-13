"""Feature gates for the read-only TechNexa demonstration.

Demo mode is deliberately narrow: the public catalogue and approved sample
documents stay available, while every operation that needs accounts, uploads,
moderation, or document processing is rejected by the backend. The frontend
mirrors these flags for presentation only; this module remains authoritative.
"""

from collections.abc import Callable

from fastapi import HTTPException, status

from app.core.config import settings

DEMO_FEATURE_UNAVAILABLE = (
    "{feature} is unavailable in the TechNexa demonstration. "
    "This is a read-only sample site."
)


def demo_unavailable_message(feature: str) -> str:
    """Return the stable, user-facing message for a disabled demo feature."""
    return DEMO_FEATURE_UNAVAILABLE.format(feature=feature)


def blocked_in_demo(feature: str) -> Callable[[], None]:
    """Return a FastAPI dependency that rejects a feature in demo mode.

    The dependency reads the module-level ``settings`` object at request time,
    so the backend stays authoritative even if the frontend build flag is
    missing or stale.
    """

    def dependency() -> None:
        if settings.demo_mode:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=demo_unavailable_message(feature),
            )

    return dependency


def demo_features() -> dict[str, bool]:
    """Return the public feature availability advertised to the frontend."""
    return {
        "demo_mode": settings.demo_mode,
        "uploads_enabled": not settings.demo_mode,
        "accounts_enabled": not settings.demo_mode,
        "processing_enabled": settings.processing_enabled,
        "guest_downloads_enabled": settings.demo_mode,
    }
