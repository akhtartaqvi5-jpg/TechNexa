"""Admin-only academic catalogue management endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_admin
from app.core.demo import blocked_in_demo
from app.database.connection import get_db
from app.models import Branch, Document, Semester, Subject
from app.schemas.academic import (
    BranchCreate,
    BranchPublic,
    BranchUpdate,
    SemesterCreate,
    SemesterPublic,
    SemesterUpdate,
    SubjectCreate,
    SubjectPublic,
    SubjectUpdate,
)

router = APIRouter(
    prefix="/admin",
    tags=["Admin catalogue"],
    dependencies=[
        Depends(blocked_in_demo("Administration")),
        Depends(require_admin),
    ],
)


def _branch_or_404(db: Session, branch_id: int) -> Branch:
    branch = db.get(Branch, branch_id)
    if branch is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Branch not found.",
        )
    return branch


def _semester_or_404(db: Session, semester_id: int) -> Semester:
    semester = db.get(Semester, semester_id)
    if semester is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Semester not found.",
        )
    return semester


def _subject_or_404(db: Session, subject_id: int) -> Subject:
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
    return subject


def _commit_or_conflict(db: Session, message: str) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=message,
        ) from None


def _validate_subject_references(
    db: Session,
    branch_id: int,
    semester_id: int,
) -> None:
    if db.get(Branch, branch_id) is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Branch not found.",
        )
    if db.get(Semester, semester_id) is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Semester not found.",
        )


def _subject_code_conflict(
    db: Session,
    branch_id: int,
    code: str,
    exclude_subject_id: int | None = None,
) -> bool:
    query = select(Subject.id).where(
        Subject.branch_id == branch_id,
        Subject.code == code,
    )
    if exclude_subject_id is not None:
        query = query.where(Subject.id != exclude_subject_id)
    return db.scalar(query) is not None


@router.post(
    "/branches",
    response_model=BranchPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create a branch",
)
def create_branch(
    payload: BranchCreate,
    db: Session = Depends(get_db),
) -> BranchPublic:
    if db.scalar(select(Branch.id).where(Branch.name == payload.name)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A branch with this name already exists.",
        )
    if db.scalar(select(Branch.id).where(Branch.code == payload.code)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A branch with this code already exists.",
        )

    branch = Branch(name=payload.name, code=payload.code)
    db.add(branch)
    _commit_or_conflict(db, "A branch with this name or code already exists.")
    db.refresh(branch)
    return BranchPublic.model_validate(branch)


@router.patch(
    "/branches/{branch_id}",
    response_model=BranchPublic,
    summary="Update a branch",
)
def update_branch(
    branch_id: int,
    payload: BranchUpdate,
    db: Session = Depends(get_db),
) -> BranchPublic:
    branch = _branch_or_404(db, branch_id)
    updates = payload.model_dump(exclude_unset=True)

    if "name" in updates:
        duplicate = db.scalar(
            select(Branch.id).where(
                Branch.name == updates["name"],
                Branch.id != branch_id,
            )
        )
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A branch with this name already exists.",
            )
        branch.name = updates["name"]

    if "code" in updates:
        duplicate = db.scalar(
            select(Branch.id).where(
                Branch.code == updates["code"],
                Branch.id != branch_id,
            )
        )
        if duplicate is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A branch with this code already exists.",
            )
        branch.code = updates["code"]

    _commit_or_conflict(db, "A branch with this name or code already exists.")
    db.refresh(branch)
    return BranchPublic.model_validate(branch)


@router.delete(
    "/branches/{branch_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an unreferenced branch",
)
def delete_branch(
    branch_id: int,
    db: Session = Depends(get_db),
) -> Response:
    branch = _branch_or_404(db, branch_id)
    subject_count = db.scalar(
        select(func.count(Subject.id)).where(Subject.branch_id == branch_id)
    ) or 0

    if subject_count:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Branch cannot be deleted while subjects reference it.",
        )

    db.delete(branch)
    _commit_or_conflict(db, "Branch cannot be deleted while it is referenced.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/semesters",
    response_model=SemesterPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create a semester",
)
def create_semester(
    payload: SemesterCreate,
    db: Session = Depends(get_db),
) -> SemesterPublic:
    if db.scalar(select(Semester.id).where(Semester.number == payload.number)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Semester {payload.number} already exists.",
        )

    semester = Semester(number=payload.number)
    db.add(semester)
    _commit_or_conflict(db, "This semester already exists.")
    db.refresh(semester)
    return SemesterPublic.model_validate(semester)


@router.patch(
    "/semesters/{semester_id}",
    response_model=SemesterPublic,
    summary="Update a semester number",
)
def update_semester(
    semester_id: int,
    payload: SemesterUpdate,
    db: Session = Depends(get_db),
) -> SemesterPublic:
    semester = _semester_or_404(db, semester_id)
    assert payload.number is not None

    duplicate = db.scalar(
        select(Semester.id).where(
            Semester.number == payload.number,
            Semester.id != semester_id,
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Semester {payload.number} already exists.",
        )

    semester.number = payload.number
    _commit_or_conflict(db, "This semester already exists.")
    db.refresh(semester)
    return SemesterPublic.model_validate(semester)


@router.delete(
    "/semesters/{semester_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an unreferenced semester",
)
def delete_semester(
    semester_id: int,
    db: Session = Depends(get_db),
) -> Response:
    semester = _semester_or_404(db, semester_id)
    subject_count = db.scalar(
        select(func.count(Subject.id)).where(Subject.semester_id == semester_id)
    ) or 0

    if subject_count:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Semester cannot be deleted while subjects reference it.",
        )

    db.delete(semester)
    _commit_or_conflict(db, "Semester cannot be deleted while it is referenced.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/subjects",
    response_model=SubjectPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Create a subject",
)
def create_subject(
    payload: SubjectCreate,
    db: Session = Depends(get_db),
) -> SubjectPublic:
    _validate_subject_references(db, payload.branch_id, payload.semester_id)

    if _subject_code_conflict(db, payload.branch_id, payload.code):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A subject with this code already exists in this branch.",
        )

    subject = Subject(
        name=payload.name,
        code=payload.code,
        branch_id=payload.branch_id,
        semester_id=payload.semester_id,
    )
    db.add(subject)
    _commit_or_conflict(
        db,
        "A subject with this code already exists in this branch.",
    )

    subject = _subject_or_404(db, subject.id)
    return SubjectPublic.model_validate(subject)


@router.patch(
    "/subjects/{subject_id}",
    response_model=SubjectPublic,
    summary="Update a subject",
)
def update_subject(
    subject_id: int,
    payload: SubjectUpdate,
    db: Session = Depends(get_db),
) -> SubjectPublic:
    subject = _subject_or_404(db, subject_id)
    updates = payload.model_dump(exclude_unset=True)

    branch_id = updates.get("branch_id", subject.branch_id)
    semester_id = updates.get("semester_id", subject.semester_id)
    _validate_subject_references(db, branch_id, semester_id)

    code = updates.get("code", subject.code)
    if _subject_code_conflict(db, branch_id, code, exclude_subject_id=subject_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A subject with this code already exists in this branch.",
        )

    for field, value in updates.items():
        setattr(subject, field, value)

    _commit_or_conflict(
        db,
        "A subject with this code already exists in this branch.",
    )

    db.expire(subject)
    subject = _subject_or_404(db, subject_id)
    return SubjectPublic.model_validate(subject)


@router.delete(
    "/subjects/{subject_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a subject that has no documents",
)
def delete_subject(
    subject_id: int,
    db: Session = Depends(get_db),
) -> Response:
    subject = _subject_or_404(db, subject_id)
    document_count = db.scalar(
        select(func.count(Document.id)).where(Document.subject_id == subject_id)
    ) or 0

    if document_count:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Subject cannot be deleted while documents reference it.",
        )

    db.delete(subject)
    _commit_or_conflict(db, "Subject cannot be deleted while it is referenced.")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
