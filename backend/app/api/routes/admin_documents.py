"""Admin document moderation, preview, and history endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.api.document_serializers import document_query, to_admin
from app.core.demo import blocked_in_demo
from app.database.base import utc_now
from app.database.connection import get_db
from app.models import Document, DocumentModerationLog, User
from app.schemas.documents import (
    DocumentAdmin,
    DocumentAdminListResponse,
    DocumentStatus,
    ModerationHistoryResponse,
    ModerationLogEntry,
    ModerationReasonRequest,
)
from app.services.document_storage import resolve_stored_file

router = APIRouter(
    prefix="/admin/documents",
    tags=["Admin documents"],
    dependencies=[
        Depends(blocked_in_demo("Administration")),
        Depends(require_admin),
    ],
)

MODERATED_VISIBILITIES = ("shared", "public")


def _document_or_404(db: Session, document_id: int) -> Document:
    document = db.scalar(document_query().where(Document.id == document_id))
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )
    return document


def _require_moderated_visibility(document: Document) -> None:
    if document.visibility not in MODERATED_VISIBILITIES:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Private documents are not part of shared moderation.",
        )


def _record_action(
    db: Session,
    *,
    document: Document,
    admin: User,
    previous_status: str,
    new_status: str,
    reason: str | None,
) -> None:
    db.add(
        DocumentModerationLog(
            document_id=document.id,
            admin_id=admin.id,
            previous_status=previous_status,
            new_status=new_status,
            reason=reason,
        )
    )


def _reload(db: Session, document_id: int) -> Document:
    db.expire_all()
    document = db.scalar(document_query().where(Document.id == document_id))
    assert document is not None
    return document


@router.get(
    "",
    response_model=DocumentAdminListResponse,
    summary="List documents for administrator management",
)
def list_documents(
    status_filter: DocumentStatus | None = Query(default=None, alias="status"),
    visibility: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> DocumentAdminListResponse:
    conditions = []
    if status_filter is not None:
        conditions.append(Document.status == status_filter)
    if visibility is not None:
        conditions.append(Document.visibility == visibility)

    total = db.scalar(select(func.count(Document.id)).where(*conditions)) or 0
    documents = db.scalars(
        document_query()
        .where(*conditions)
        .order_by(Document.uploaded_at.desc(), Document.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return DocumentAdminListResponse(
        items=[to_admin(document) for document in documents],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/pending",
    response_model=DocumentAdminListResponse,
    summary="List shared uploads awaiting moderation",
)
def list_pending_documents(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> DocumentAdminListResponse:
    conditions = [
        Document.status == "pending",
        Document.visibility.in_(MODERATED_VISIBILITIES),
    ]
    total = db.scalar(select(func.count(Document.id)).where(*conditions)) or 0
    documents = db.scalars(
        document_query()
        .where(*conditions)
        .order_by(Document.uploaded_at.asc(), Document.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return DocumentAdminListResponse(
        items=[to_admin(document) for document in documents],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{document_id}",
    response_model=DocumentAdmin,
    summary="Get administrator metadata for one document",
)
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
) -> DocumentAdmin:
    return to_admin(_document_or_404(db, document_id))


@router.get(
    "/{document_id}/preview",
    summary="Preview any submitted document safely",
)
def preview_document(
    document_id: int,
    db: Session = Depends(get_db),
) -> FileResponse:
    document = _document_or_404(db, document_id)

    try:
        path = resolve_stored_file(document.file_path)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The document file is unavailable.",
        ) from None

    return FileResponse(
        path,
        media_type=document.mime_type or "application/octet-stream",
        filename=document.original_filename or f"document-{document.id}",
        content_disposition_type="inline",
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.post(
    "/{document_id}/approve",
    response_model=DocumentAdmin,
    summary="Approve a pending shared document",
)
def approve_document(
    document_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DocumentAdmin:
    document = _document_or_404(db, document_id)
    _require_moderated_visibility(document)

    if document.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only pending documents can be approved.",
        )

    previous_status = document.status
    document.status = "approved"
    document.approved_by_id = admin.id
    document.approved_at = utc_now()
    document.moderation_reason = None
    _record_action(
        db,
        document=document,
        admin=admin,
        previous_status=previous_status,
        new_status="approved",
        reason=None,
    )
    db.commit()

    return to_admin(_reload(db, document_id))


@router.post(
    "/{document_id}/reject",
    response_model=DocumentAdmin,
    summary="Reject a pending shared document with a reason",
)
def reject_document(
    document_id: int,
    payload: ModerationReasonRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DocumentAdmin:
    document = _document_or_404(db, document_id)
    _require_moderated_visibility(document)

    if document.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only pending documents can be rejected.",
        )

    previous_status = document.status
    document.status = "rejected"
    document.approved_by_id = None
    document.approved_at = None
    document.moderation_reason = payload.reason
    _record_action(
        db,
        document=document,
        admin=admin,
        previous_status=previous_status,
        new_status="rejected",
        reason=payload.reason,
    )
    db.commit()

    return to_admin(_reload(db, document_id))


@router.post(
    "/{document_id}/remove",
    response_model=DocumentAdmin,
    summary="Remove an approved shared document with a reason",
)
def remove_document(
    document_id: int,
    payload: ModerationReasonRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DocumentAdmin:
    document = _document_or_404(db, document_id)
    _require_moderated_visibility(document)

    if document.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only approved documents can be removed.",
        )

    previous_status = document.status
    document.status = "removed"
    document.moderation_reason = payload.reason
    _record_action(
        db,
        document=document,
        admin=admin,
        previous_status=previous_status,
        new_status="removed",
        reason=payload.reason,
    )
    db.commit()

    return to_admin(_reload(db, document_id))


@router.get(
    "/{document_id}/moderation-history",
    response_model=ModerationHistoryResponse,
    summary="Read the preserved moderation history for a document",
)
def moderation_history(
    document_id: int,
    db: Session = Depends(get_db),
) -> ModerationHistoryResponse:
    document = _document_or_404(db, document_id)

    entries = [
        ModerationLogEntry(
            id=log.id,
            admin_id=log.admin_id,
            admin_name=log.admin.name if log.admin else None,
            previous_status=log.previous_status,
            new_status=log.new_status,
            reason=log.reason,
            created_at=log.created_at,
        )
        for log in sorted(
            document.moderation_logs,
            key=lambda item: (item.created_at, item.id),
        )
    ]

    return ModerationHistoryResponse(document_id=document.id, items=entries)
