"""Document, page extraction, document chunk, and moderation log models."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    LargeBinary,
    String,
    Text,
    UniqueConstraint,
    false,
)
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
    - processing_status: ``pending``, ``processing``, ``completed``, ``failed``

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
    is_demo: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=false(),
        index=True,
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
    processing_status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pending",
        server_default="pending",
        index=True,
    )
    processing_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    processed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    page_count: Mapped[int | None] = mapped_column(nullable=True)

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
    pages: Mapped[list["DocumentPage"]] = relationship(
        back_populates="document",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="DocumentPage.page_number",
    )
    moderation_logs: Mapped[list["DocumentModerationLog"]] = relationship(
        back_populates="document",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="DocumentModerationLog.created_at",
    )

    def __repr__(self) -> str:
        return f"Document(id={self.id!r}, title={self.title!r})"


class DocumentPage(Base):
    """One page of extracted text from a processed document.

    Rows are replaced as a set when a document is reprocessed, so a document
    never accumulates duplicate page numbers.
    """

    __tablename__ = "document_pages"
    __table_args__ = (
        UniqueConstraint(
            "document_id",
            "page_number",
            name="uq_document_pages_document_page",
        ),
        Index(
            "ix_document_pages_document_status",
            "document_id",
            "processing_status",
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    document_id: Mapped[int] = mapped_column(
        ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    page_number: Mapped[int] = mapped_column(nullable=False)
    extracted_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    extraction_method: Mapped[str] = mapped_column(
        String(30), nullable=False, default="none"
    )
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    processing_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="completed"
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    document: Mapped["Document"] = relationship(back_populates="pages")

    def __repr__(self) -> str:
        return (
            f"DocumentPage(id={self.id!r}, document_id={self.document_id!r}, "
            f"page_number={self.page_number!r})"
        )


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


class DocumentFile(Base):
    """Stored bytes for a document when ``STORAGE_BACKEND=database``.

    A free Render web service cannot attach a persistent disk, so uploads are
    kept in Postgres instead of the local filesystem. Rows are keyed by the
    same generated ``Document.file_path`` value used by the local backend, so
    switching backends never requires rewriting document metadata.

    Files are written before their ``Document`` row exists and are removed on
    delete, so this table deliberately has no foreign key to ``documents``.
    """

    __tablename__ = "document_files"

    id: Mapped[int] = mapped_column(primary_key=True)
    storage_path: Mapped[str] = mapped_column(
        String(500), nullable=False, unique=True, index=True
    )
    content: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    size: Mapped[int] = mapped_column(nullable=False)
    sha256_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    def __repr__(self) -> str:
        return (
            f"DocumentFile(id={self.id!r}, storage_path={self.storage_path!r}, "
            f"size={self.size!r})"
        )
