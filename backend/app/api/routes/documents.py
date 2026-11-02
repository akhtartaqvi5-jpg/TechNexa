"""Public repository metadata endpoints.

Only approved documents with shared/public visibility are ever returned.
Pending, rejected, removed, and private documents are excluded at the query
level, and the response schema intentionally omits file paths and owner data.
"""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database.connection import get_db
from app.models import Document, Subject
from app.schemas.academic import BranchSummary, SemesterPublic
from app.schemas.documents import (
    DocumentListResponse,
    DocumentPublic,
    DocumentSubject,
    DocumentType,
)

router = APIRouter(prefix="/documents", tags=["Repository"])

PUBLIC_STATUS = "approved"
PUBLIC_VISIBILITIES = ("shared", "public")


def _public_document_filters() -> list:
    return [
        Document.status == PUBLIC_STATUS,
        Document.visibility.in_(PUBLIC_VISIBILITIES),
    ]


def _to_public(document: Document) -> DocumentPublic:
    subject = document.subject

    return DocumentPublic(
        id=document.id,
        title=document.title,
        document_type=document.document_type,
        visibility=document.visibility,
        status=document.status,
        exam_year=document.exam_year,
        uploaded_at=document.uploaded_at,
        subject=DocumentSubject.model_validate(subject) if subject else None,
        branch=BranchSummary.model_validate(subject.branch) if subject else None,
        semester=SemesterPublic.model_validate(subject.semester) if subject else None,
    )


@router.get(
    "",
    response_model=DocumentListResponse,
    summary="List approved shared document metadata",
)
def list_documents(
    branch_id: int | None = Query(default=None, ge=1),
    semester_id: int | None = Query(default=None, ge=1),
    subject_id: int | None = Query(default=None, ge=1),
    document_type: DocumentType | None = Query(default=None),
    exam_year: int | None = Query(default=None, ge=1900, le=2100),
    q: str | None = Query(default=None, min_length=1, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> DocumentListResponse:
    conditions = _public_document_filters()
    needs_subject_join = branch_id is not None or semester_id is not None

    if subject_id is not None:
        conditions.append(Document.subject_id == subject_id)
    if document_type is not None:
        conditions.append(Document.document_type == document_type)
    if exam_year is not None:
        conditions.append(Document.exam_year == exam_year)
    if q is not None and q.strip():
        conditions.append(Document.title.ilike(f"%{q.strip()}%"))
    if branch_id is not None:
        conditions.append(Subject.branch_id == branch_id)
    if semester_id is not None:
        conditions.append(Subject.semester_id == semester_id)

    count_query = select(func.count(Document.id))
    list_query = select(Document).options(
        joinedload(Document.subject).joinedload(Subject.branch),
        joinedload(Document.subject).joinedload(Subject.semester),
    )

    if needs_subject_join:
        count_query = count_query.join(Document.subject)
        list_query = list_query.join(Document.subject)

    total = db.scalar(count_query.where(*conditions)) or 0

    documents = db.scalars(
        list_query.where(*conditions)
        .order_by(Document.uploaded_at.desc(), Document.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return DocumentListResponse(
        items=[_to_public(document) for document in documents],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{document_id}",
    response_model=DocumentPublic,
    summary="Get approved shared metadata for one document",
)
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
) -> DocumentPublic:
    document = db.scalar(
        select(Document)
        .options(
            joinedload(Document.subject).joinedload(Subject.branch),
            joinedload(Document.subject).joinedload(Subject.semester),
        )
        .where(Document.id == document_id, *_public_document_filters())
    )

    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    return _to_public(document)
