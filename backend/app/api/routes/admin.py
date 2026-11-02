"""Minimal admin-only endpoint used to verify role authorization.

This is not the Phase 4 admin dashboard; it exists so the reusable
``require_admin`` dependency can be exercised and tested.
"""

from fastapi import APIRouter, Depends

from app.api.deps import require_admin
from app.models import User

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/status", summary="Verify that the caller has admin access")
def admin_status(
    _admin: User = Depends(require_admin),
) -> dict[str, str]:
    return {"status": "ok", "message": "Admin access granted."}
