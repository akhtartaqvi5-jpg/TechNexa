"""Health check endpoints."""

import logging

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.connection import get_db

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Health"])


class HealthResponse(BaseModel):
    """Response returned by the API health check."""

    status: str
    service: str
    version: str
    message: str


class DatabaseHealthResponse(BaseModel):
    """Response returned by the database health check."""

    status: str
    database: str


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Check that the TechNexa API is running",
)
def health_check() -> HealthResponse:
    """Return a small status payload without exposing server internals."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        message="TechNexa backend is running.",
    )


@router.get(
    "/health/database",
    response_model=DatabaseHealthResponse,
    summary="Check that the SQLite database is reachable",
    responses={
        status.HTTP_503_SERVICE_UNAVAILABLE: {
            "model": DatabaseHealthResponse,
            "description": "The database connection failed.",
        }
    },
)
def database_health(db: Session = Depends(get_db)):
    """Run a lightweight query to verify the SQLite connection."""
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        logger.exception("Database health check failed")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "error", "database": "unavailable"},
        )

    return DatabaseHealthResponse(status="ok", database="connected")
