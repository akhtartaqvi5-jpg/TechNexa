"""Pydantic schemas for repository, owner, and moderation document data.

Public schemas deliberately omit storage paths, hashes, file sizes, owner ids,
and moderation reasons. Owner and admin schemas add only the fields each role
needs to manage an upload.
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.academic import BranchSummary, SemesterPublic

DocumentType = Literal["pyq", "notes", "assignment", "other", "reference"]
DocumentStatus = Literal["pending", "approved", "rejected", "removed"]
DocumentVisibility = Literal["private", "shared", "public"]
ProcessingStatus = Literal["pending", "processing", "completed", "failed"]
PageProcessingStatus = Literal["completed", "needs_review", "failed"]
ExtractionMethod = Literal["pdf_text", "ocr", "none"]


class DocumentSubject(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    code: str


class DocumentPublic(BaseModel):
    """Safe metadata only: no file paths, owner ids, or private fields."""

    id: int
    title: str
    document_type: DocumentType
    visibility: str
    status: str
    exam_year: int | None
    unit: str | None
    description: str | None
    mime_type: str | None
    uploaded_at: datetime
    is_demo: bool = False
    subject: DocumentSubject | None
    branch: BranchSummary | None
    semester: SemesterPublic | None


class DocumentListResponse(BaseModel):
    items: list[DocumentPublic]
    total: int
    page: int
    page_size: int


class DocumentOwner(BaseModel):
    """Owner-facing metadata for an upload or private library item."""

    id: int
    title: str
    document_type: DocumentType
    visibility: DocumentVisibility
    status: DocumentStatus
    exam_year: int | None
    unit: str | None
    description: str | None
    original_filename: str | None
    mime_type: str | None
    file_size: int | None
    uploaded_at: datetime
    approved_at: datetime | None
    moderation_reason: str | None
    owner_id: int
    is_demo: bool = False
    processing_status: ProcessingStatus
    processing_error: str | None
    processed_at: datetime | None
    page_count: int | None
    subject: DocumentSubject | None
    branch: BranchSummary | None
    semester: SemesterPublic | None


class DocumentOwnerListResponse(BaseModel):
    items: list[DocumentOwner]
    total: int
    page: int
    page_size: int


class DocumentOwnerSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str


class AdminUserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class DocumentAdmin(DocumentOwner):
    """Admin-facing metadata with the uploader and approver identity."""

    owner: DocumentOwnerSummary
    approved_by: AdminUserSummary | None


class DocumentAdminListResponse(BaseModel):
    items: list[DocumentAdmin]
    total: int
    page: int
    page_size: int


class ModerationReasonRequest(BaseModel):
    """Mandatory, trimmed reason for a rejection or removal."""

    model_config = ConfigDict(extra="forbid")

    reason: str = Field(min_length=3, max_length=500)

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Please provide a reason of at least 3 characters.")
        return cleaned


class ModerationLogEntry(BaseModel):
    id: int
    admin_id: int | None
    admin_name: str | None
    previous_status: str
    new_status: str
    reason: str | None
    created_at: datetime


class ModerationHistoryResponse(BaseModel):
    document_id: int
    items: list[ModerationLogEntry]


class DocumentProcessingStatus(BaseModel):
    """Safe processing metadata for an owner or administrator."""

    document_id: int
    processing_status: ProcessingStatus
    processing_error: str | None
    processed_at: datetime | None
    page_count: int | None
    pages_total: int
    pages_completed: int
    pages_needs_review: int
    pages_failed: int
    ocr_available: bool


class ExtractedPage(BaseModel):
    page_number: int
    extracted_text: str
    extraction_method: ExtractionMethod
    confidence: float | None
    processing_status: PageProcessingStatus
    error_message: str | None


class ExtractedPageListResponse(BaseModel):
    document_id: int
    items: list[ExtractedPage]
    total: int
    page: int
    page_size: int


class ReprocessResponse(DocumentProcessingStatus):
    queued: bool
