"""TechNexa FastAPI application entry point."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import settings
from app.database.base import init_db
from app.services.document_processor import (
    recover_interrupted_documents,
    shutdown_processing,
)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Create the database, recover queued work, and serve requests."""
    init_db()
    recover_interrupted_documents()
    yield
    shutdown_processing()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "Backend for TechNexa, an engineering students' learning platform. "
        "It provides authentication, the academic catalogue, secure uploads "
        "and moderation, protected document delivery, and local page-level "
        "text extraction with OCR."
    ),
    lifespan=lifespan,
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    _request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    """Return validation errors without echoing submitted values.

    FastAPI's default 422 body includes the invalid input, which could expose
    passwords. Only the location, message, and error type are returned here.
    """
    errors = [
        {
            "loc": list(error.get("loc", [])),
            "msg": error.get("msg", "Invalid value"),
            "type": error.get("type", "value_error"),
        }
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.api_prefix)
