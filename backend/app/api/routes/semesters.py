"""Public read-only semester endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models import Semester
from app.schemas.academic import SemesterPublic

router = APIRouter(prefix="/semesters", tags=["Catalogue"])


@router.get(
    "",
    response_model=list[SemesterPublic],
    summary="List configured semesters",
)
def list_semesters(db: Session = Depends(get_db)) -> list[SemesterPublic]:
    semesters = db.scalars(select(Semester).order_by(Semester.number)).all()
    return [SemesterPublic.model_validate(semester) for semester in semesters]
