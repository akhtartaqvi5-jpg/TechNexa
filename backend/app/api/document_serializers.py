"""Serializers shared by public, owner, and admin document routes."""

from sqlalchemy import Select, select
from sqlalchemy.orm import joinedload, selectinload

from app.models import Document, Subject
from app.schemas.academic import BranchSummary, SemesterPublic
from app.schemas.documents import (
    AdminUserSummary,
    DocumentAdmin,
    DocumentOwner,
    DocumentOwnerSummary,
    DocumentPublic,
    DocumentSubject,
)


def public_document_query() -> Select:
    """A document query with only the relationships used by public output."""
    return select(Document).options(
        joinedload(Document.subject).joinedload(Subject.branch),
        joinedload(Document.subject).joinedload(Subject.semester),
    )


def document_query() -> Select:
    """A document query with every relationship needed by a serializer."""
    return select(Document).options(
        joinedload(Document.subject).joinedload(Subject.branch),
        joinedload(Document.subject).joinedload(Subject.semester),
        joinedload(Document.owner),
        joinedload(Document.approved_by),
        selectinload(Document.moderation_logs),
    )


def to_public(document: Document) -> DocumentPublic:
    subject = document.subject
    return DocumentPublic(
        id=document.id,
        title=document.title,
        document_type=document.document_type,
        visibility=document.visibility,
        status=document.status,
        exam_year=document.exam_year,
        unit=document.unit,
        description=document.description,
        mime_type=document.mime_type,
        uploaded_at=document.uploaded_at,
        is_demo=document.is_demo,
        subject=DocumentSubject.model_validate(subject) if subject else None,
        branch=BranchSummary.model_validate(subject.branch) if subject else None,
        semester=SemesterPublic.model_validate(subject.semester) if subject else None,
    )


def to_owner(document: Document) -> DocumentOwner:
    subject = document.subject
    return DocumentOwner(
        id=document.id,
        title=document.title,
        document_type=document.document_type,
        visibility=document.visibility,
        status=document.status,
        exam_year=document.exam_year,
        unit=document.unit,
        description=document.description,
        original_filename=document.original_filename,
        mime_type=document.mime_type,
        file_size=document.file_size,
        uploaded_at=document.uploaded_at,
        approved_at=document.approved_at,
        moderation_reason=document.moderation_reason,
        owner_id=document.owner_id,
        is_demo=document.is_demo,
        processing_status=document.processing_status,
        processing_error=document.processing_error,
        processed_at=document.processed_at,
        page_count=document.page_count,
        subject=DocumentSubject.model_validate(subject) if subject else None,
        branch=BranchSummary.model_validate(subject.branch) if subject else None,
        semester=SemesterPublic.model_validate(subject.semester) if subject else None,
    )


def to_admin(document: Document) -> DocumentAdmin:
    owner = document.owner
    approved_by = document.approved_by
    base = to_owner(document)

    return DocumentAdmin(
        **base.model_dump(),
        owner=DocumentOwnerSummary.model_validate(owner),
        approved_by=(
            AdminUserSummary.model_validate(approved_by) if approved_by else None
        ),
    )
