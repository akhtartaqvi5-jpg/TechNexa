"""Pydantic schemas for safe, public document metadata."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from app.schemas.academic import BranchSummary, SemesterPublic

DocumentType = Literal["pyq", "notes", "reference"]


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
    uploaded_at: datetime
    subject: DocumentSubject | None
    branch: BranchSummary | None
    semester: SemesterPublic | None


class DocumentListResponse(BaseModel):
    items: list[DocumentPublic]
    total: int
    page: int
    page_size: int
