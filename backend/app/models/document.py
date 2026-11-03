"""Document, document chunk, and moderation log models."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, utc_now

if TYPE_CHECKING:
    from app.models.academic import Subject
    from app.models.user import User


class Document(Base):
    """An uploaded study document.

    Allowed values are validated by the API layer:

    - document_type: ``pyq``, ``notes``, ``assignment``, ``other``, ``reference``
    - visibility: ``private``, ``shared`` (``public`` is kept for legacy rows)
    - status: ``pending``, ``approved``, ``rejected``, ``removed``

    ``file_path`` is always a generated path relative to the private upload
    root. It never contains the original filename or caller-supplied path
    components.
    """

    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    document_type: Mapped[str] = mapped_column(String(30), nullable=False)
    visibility: Mapped[str] = mapped_column(
        String(20), nullable=False, default="private", server_default="private"
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="pending", server_default="pending"
    )
    file_path: Mapped[str] = mapped_column(String(500), nullable=False, unique=True)
    original_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    mime_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    file_size: Mapped[int | None] = mapped_column(nullable=True)
    sha256_hash: Mapped[str | None] = mapped_column(
        String(64), nullable=True, index=True
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    unit: Mapped[str | None] = mapped_column(String(50), nullable=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    subject_id: Mapped[int | None] = mapped_column(
        ForeignKey("subjects.id", ondelete="SET NULL"), nullable=True, index=True
    )
    exam_year: Mapped[int | None] = mapped_column(nullable=True, index=True)
    approved_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    approved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    moderation_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    owner: Mapped["User"] = relationship(
        back_populates="documents",
        foreign_keys=[owner_id],
    )
    approved_by: Mapped["User | None"] = relationship(foreign_keys=[approved_by_id])
    subject: Mapped["Subject | None"] = relationship(back_populates="documents")
    chunks: Mapped[list["DocumentChunk"]] = relationship(
        back_populates="document",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    moderation_logs: Mapped[list["DocumentModerationLog"]] = relationship(
        back_populates="document",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="DocumentModerationLog.created_at",
    )

    def __repr__(self) -> str:
        return f"Document(id={self.id!r}, title={self.title!r})"


class DocumentChunk(Base):
    """A page of extracted text belonging to a document."""

    __tablename__ = "document_chunks"

    id: Mapped[int] = mapped_column(primary_key=True)
    document_id: Mapped[int] = mapped_column(
        ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    page_number: Mapped[int | None] = mapped_column(nullable=True)
    extracted_text: Mapped[str] = mapped_column(Text, nullable=False)

    document: Mapped["Document"] = relationship(back_populates="chunks")

    def __repr__(self) -> str:
        return (
            f"DocumentChunk(id={self.id!r}, document_id={self.document_id!r}, "
            f"page_number={self.page_number!r})"
        )


class DocumentModerationLog(Base):
    """An immutable record of one moderation action."""

    __tablename__ = "document_moderation_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    document_id: Mapped[int] = mapped_column(
        ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    admin_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    previous_status: Mapped[str] = mapped_column(String(20), nullable=False)
    new_status: Mapped[str] = mapped_column(String(20), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    document: Mapped["Document"] = relationship(back_populates="moderation_logs")
    admin: Mapped["User | None"] = relationship()

    def __repr__(self) -> str:
        return (
            f"DocumentModerationLog(id={self.id!r}, "
            f"document_id={self.document_id!r}, new_status={self.new_status!r})"
        )
