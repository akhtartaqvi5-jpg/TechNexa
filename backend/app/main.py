"""TechNexa FastAPI application entry point."""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.config import settings
from app.database.base import init_db
from app.services.demo_seed import prepare_demo_runtime, seed_demo_data
from app.services.document_processor import (
    recover_interrupted_documents,
    shutdown_processing,
)
from app.services.provisioning import provision_runtime

logger = logging.getLogger(__name__)


def _documentation_urls(app_env: str) -> dict[str, str | None]:
    """Expose interactive API documentation only outside production.

    A public deployment should not advertise its full API surface. Local
    development keeps /docs, /redoc, and /openapi.json available.
    """
    if app_env == "production":
        return {"docs_url": None, "redoc_url": None, "openapi_url": None}
    return {
        "docs_url": "/docs",
        "redoc_url": "/redoc",
        "openapi_url": "/openapi.json",
    }


def _security_headers(app_env: str) -> dict[str, str]:
    """Return response headers that are safe for the API and its previews.

    Document previews use blob URLs created by the frontend, so
    ``X-Frame-Options`` does not block the inline PDF viewer. HSTS is only
    sent in production; local HTTP development is unaffected.
    """
    headers = {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    }
    if app_env == "production":
        headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains"
        )
    return headers


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Create the database, seed demo content, and serve requests."""
    if settings.demo_mode:
        prepare_demo_runtime()

    init_db()
    recover_interrupted_documents()

    if settings.demo_mode:
        result = seed_demo_data()
        logger.info(
            "Demo mode is enabled. Runtime data is disposable and is rebuilt "
            "from the image on every start (%s).",
            result.summary(),
        )
    elif settings.seed_catalogue or settings.admin_email:
        provisioned = provision_runtime()
        logger.info(
            "Startup provisioning complete (%s).",
            provisioned.summary(),
        )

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
    **_documentation_urls(settings.app_env),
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


@app.exception_handler(Exception)
async def unhandled_exception_handler(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    """Log unexpected failures without exposing internals to the client."""
    logger.exception(
        "Unhandled error while processing %s %s",
        request.method,
        request.url.path,
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error."},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Add baseline security headers to every response, including CORS."""
    response = await call_next(request)
    for name, value in _security_headers(settings.app_env).items():
        response.headers.setdefault(name, value)
    return response


app.include_router(api_router, prefix=settings.api_prefix)
