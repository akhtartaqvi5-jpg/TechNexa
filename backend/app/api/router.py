"""Aggregate router for the TechNexa API."""

from fastapi import APIRouter

from app.api.routes import (
    admin,
    admin_catalogue,
    admin_documents,
    auth,
    branches,
    documents,
    health,
    runtime_config,
    semesters,
    subjects,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(runtime_config.router)
api_router.include_router(auth.router)
api_router.include_router(branches.router)
api_router.include_router(semesters.router)
api_router.include_router(subjects.router)
api_router.include_router(documents.router)
api_router.include_router(admin.router)
api_router.include_router(admin_catalogue.router)
api_router.include_router(admin_documents.router)

__all__ = ["api_router"]
