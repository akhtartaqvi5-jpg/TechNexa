"""Academic catalog models: branches, semesters, and subjects."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, utc_now

if TYPE_CHECKING:
    from app.models.document import Document


class Branch(Base):
    """An engineering branch, such as Computer Science."""

    __tablename__ = "branches"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    code: Mapped[str] = mapped_column(String(10), nullable=False, unique=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        server_default=text("CURRENT_TIMESTAMP"),
    )

    subjects: Mapped[list["Subject"]] = relationship(back_populates="branch")

    def __repr__(self) -> str:
        return f"Branch(id={self.id!r}, code={self.code!r})"


class Semester(Base):
    """A semester number shared across branches."""

    __tablename__ = "semesters"
    __table_args__ = (
        CheckConstraint("number > 0", name="ck_semesters_number_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[int] = mapped_column(nullable=False, unique=True)

    subjects: Mapped[list["Subject"]] = relationship(back_populates="semester")

    def __repr__(self) -> str:
        return f"Semester(id={self.id!r}, number={self.number!r})"


class Subject(Base):
    """A subject offered by a branch in a specific semester."""

    __tablename__ = "subjects"
    __table_args__ = (
        UniqueConstraint("branch_id", "code", name="uq_subjects_branch_code"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)
    branch_id: Mapped[int] = mapped_column(
        ForeignKey("branches.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    semester_id: Mapped[int] = mapped_column(
        ForeignKey("semesters.id", ondelete="RESTRICT"), nullable=False, index=True
    )

    branch: Mapped["Branch"] = relationship(back_populates="subjects")
    semester: Mapped["Semester"] = relationship(back_populates="subjects")
    documents: Mapped[list["Document"]] = relationship(back_populates="subject")

    def __repr__(self) -> str:
        return f"Subject(id={self.id!r}, code={self.code!r})"
