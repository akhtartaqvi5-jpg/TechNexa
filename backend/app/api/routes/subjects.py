"""Public read-only subject endpoints with filtering and pagination."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.database.connection import get_db
from app.models import Subject
from app.schemas.academic import SubjectListResponse, SubjectPublic

router = APIRouter(prefix="/subjects", tags=["Catalogue"])


@router.get(
    "",
    response_model=SubjectListResponse,
    summary="List subjects with optional branch, semester, and text filters",
)
def list_subjects(
    branch_id: int | None = Query(default=None, ge=1),
    semester_id: int | None = Query(default=None, ge=1),
    q: str | None = Query(default=None, min_length=1, max_length=100),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> SubjectListResponse:
    conditions = []

    if branch_id is not None:
        conditions.append(Subject.branch_id == branch_id)
    if semester_id is not None:
        conditions.append(Subject.semester_id == semester_id)

    if q is not None and q.strip():
        search = f"%{q.strip()}%"
        conditions.append(
            or_(Subject.name.ilike(search), Subject.code.ilike(search))
        )

    total = db.scalar(
        select(func.count(Subject.id)).where(*conditions)
    ) or 0

    subjects = db.scalars(
        select(Subject)
        .options(joinedload(Subject.branch), joinedload(Subject.semester))
        .where(*conditions)
        .order_by(Subject.name, Subject.id)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return SubjectListResponse(
        items=[SubjectPublic.model_validate(subject) for subject in subjects],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{subject_id}",
    response_model=SubjectPublic,
    summary="Get a single subject with its branch and semester",
)
def get_subject(
    subject_id: int,
    db: Session = Depends(get_db),
) -> SubjectPublic:
    subject = db.scalar(
        select(Subject)
        .options(joinedload(Subject.branch), joinedload(Subject.semester))
        .where(Subject.id == subject_id)
    )
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subject not found.",
        )
    return SubjectPublic.model_validate(subject)
