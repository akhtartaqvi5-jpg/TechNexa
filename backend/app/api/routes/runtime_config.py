"""Public runtime configuration for the frontend.

The frontend uses these flags to hide unavailable features and explain the
demonstration. The backend remains authoritative: each disabled route enforces
its own demo guard regardless of what the frontend believes.
"""

from fastapi import APIRouter
from pydantic import BaseModel

from app.core.demo import demo_features

router = APIRouter(tags=["Runtime configuration"])


class RuntimeConfig(BaseModel):
    """Feature availability advertised to the web client."""

    demo_mode: bool
    uploads_enabled: bool
    accounts_enabled: bool
    processing_enabled: bool
    guest_downloads_enabled: bool


@router.get(
    "/config",
    response_model=RuntimeConfig,
    summary="Read public runtime feature availability",
)
def runtime_config() -> RuntimeConfig:
    return RuntimeConfig(**demo_features())
