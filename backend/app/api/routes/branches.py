"""Public read-only branch endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models import Branch
from app.schemas.academic import BranchPublic

router = APIRouter(prefix="/branches", tags=["Catalogue"])


@router.get(
    "",
    response_model=list[BranchPublic],
    summary="List engineering branches",
)
def list_branches(db: Session = Depends(get_db)) -> list[BranchPublic]:
    branches = db.scalars(select(Branch).order_by(Branch.name, Branch.id)).all()
    return [BranchPublic.model_validate(branch) for branch in branches]


@router.get(
    "/{branch_id}",
    response_model=BranchPublic,
    summary="Get a single branch",
)
def get_branch(
    branch_id: int,
    db: Session = Depends(get_db),
) -> BranchPublic:
    branch = db.get(Branch, branch_id)
    if branch is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Branch not found.",
        )
    return BranchPublic.model_validate(branch)
