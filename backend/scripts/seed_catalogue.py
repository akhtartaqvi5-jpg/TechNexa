"""Repeatable branch and subject catalogue seeding.

Usage (from backend/ with the virtual environment active):

    python -m scripts.seed_semesters
    python -m scripts.seed_catalogue --file catalogue.json

The JSON file has this shape:

    {
      "branches": [
        {"name": "Computer Science", "code": "CSE"}
      ],
      "subjects": [
        {
          "name": "Data Structures",
          "code": "CS201",
          "branch_code": "CSE",
          "semester": 3
        }
      ]
    }

Semesters 1-8 must already exist; run ``scripts.seed_semesters`` first.
Existing branches and subjects are never updated, duplicated, or deleted. A
second run with the same file reports them as skipped.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database.connection import SessionLocal
from app.models import Branch, Semester, Subject
from app.schemas.academic import BranchCreate, SubjectCreate


class CatalogueSeedError(RuntimeError):
    """Raised when the seed file is invalid or references missing data."""


@dataclass
class SeedResult:
    """Summary of a catalogue seed run."""

    branches_created: list[str] = field(default_factory=list)
    branches_skipped: list[str] = field(default_factory=list)
    subjects_created: list[str] = field(default_factory=list)
    subjects_skipped: list[str] = field(default_factory=list)


def _require_list(payload: Mapping[str, Any], key: str) -> list[Any]:
    value = payload.get(key, [])
    if not isinstance(value, list):
        raise CatalogueSeedError(f'"{key}" must be a JSON list.')
    return value


def _validate_branch(item: Any, index: int) -> BranchCreate:
    if not isinstance(item, dict):
        raise CatalogueSeedError(f"branches[{index}] must be a JSON object.")
    try:
        return BranchCreate(**item)
    except ValidationError as exc:
        raise CatalogueSeedError(
            f"branches[{index}] is invalid: {exc.errors()}"
        ) from exc


def _validate_subject(
    item: Any,
    index: int,
    branch_id: int,
    semester_id: int,
) -> SubjectCreate:
    if not isinstance(item, dict):
        raise CatalogueSeedError(f"subjects[{index}] must be a JSON object.")

    data = {**item, "branch_id": branch_id, "semester_id": semester_id}
    data.pop("branch_code", None)
    data.pop("semester", None)

    try:
        return SubjectCreate(**data)
    except ValidationError as exc:
        raise CatalogueSeedError(
            f"subjects[{index}] is invalid: {exc.errors()}"
        ) from exc


def seed_catalogue(
    payload: Mapping[str, Any],
    session_factory: Callable[[], Session] = SessionLocal,
) -> SeedResult:
    """Seed branches and subjects atomically and idempotently.

    The entire seed runs in one transaction. If any entry is invalid, the
    transaction is rolled back so a partially seeded catalogue is never
    committed.
    """
    branches = _require_list(payload, "branches")
    subjects = _require_list(payload, "subjects")

    validated_branches = [
        _validate_branch(item, index) for index, item in enumerate(branches)
    ]

    result = SeedResult()

    with session_factory() as db:
        try:
            existing_branches = db.scalars(select(Branch)).all()
            branches_by_code = {branch.code: branch for branch in existing_branches}
            branches_by_name = {branch.name: branch for branch in existing_branches}
            branch_ids: dict[str, int] = {}
            seen_branch_codes: set[str] = set()

            for branch in validated_branches:
                if branch.code in seen_branch_codes:
                    raise CatalogueSeedError(
                        f"Branch code {branch.code!r} appears more than once "
                        "in the seed file."
                    )
                seen_branch_codes.add(branch.code)

                existing = branches_by_code.get(branch.code)
                if existing is not None:
                    if existing.name != branch.name:
                        raise CatalogueSeedError(
                            f"Branch code {branch.code!r} already exists with "
                            "a different name."
                        )
                    branch_ids[branch.code] = existing.id
                    result.branches_skipped.append(branch.code)
                    continue

                if branch.name in branches_by_name:
                    raise CatalogueSeedError(
                        f"Branch name {branch.name!r} already exists with "
                        "a different code."
                    )

                model = Branch(name=branch.name, code=branch.code)
                db.add(model)
                db.flush()
                branches_by_code[branch.code] = model
                branches_by_name[branch.name] = model
                branch_ids[branch.code] = model.id
                result.branches_created.append(branch.code)

            semesters = {
                semester.number: semester.id
                for semester in db.scalars(select(Semester)).all()
            }

            seen_subjects: set[tuple[int, str]] = set()
            for index, item in enumerate(subjects):
                if not isinstance(item, dict):
                    raise CatalogueSeedError(
                        f"subjects[{index}] must be a JSON object."
                    )

                branch_code = str(item.get("branch_code", "")).strip().upper()
                if not branch_code:
                    raise CatalogueSeedError(
                        f'subjects[{index}] must include "branch_code".'
                    )
                if branch_code not in branch_ids:
                    raise CatalogueSeedError(
                        f"subjects[{index}] references unknown branch code "
                        f"{branch_code!r}. Add it to the seed file or the catalogue."
                    )

                semester_number = item.get("semester")
                if not isinstance(semester_number, int) or isinstance(
                    semester_number, bool
                ):
                    raise CatalogueSeedError(
                        f'subjects[{index}] must include an integer "semester".'
                    )

                semester_id = semesters.get(semester_number)
                if semester_id is None:
                    raise CatalogueSeedError(
                        f"subjects[{index}] references semester "
                        f"{semester_number}, which does not exist. Run "
                        "`python -m scripts.seed_semesters` first."
                    )

                subject = _validate_subject(
                    item,
                    index,
                    branch_ids[branch_code],
                    semester_id,
                )

                subject_key = (subject.branch_id, subject.code)
                if subject_key in seen_subjects:
                    raise CatalogueSeedError(
                        f"Subject {branch_code}:{subject.code} appears more "
                        "than once in the seed file."
                    )
                seen_subjects.add(subject_key)

                existing_subject = db.scalar(
                    select(Subject).where(
                        Subject.branch_id == subject.branch_id,
                        Subject.code == subject.code,
                    )
                )
                label = f"{branch_code}:{subject.code}"
                if existing_subject is not None:
                    if existing_subject.name != subject.name:
                        raise CatalogueSeedError(
                            f"Subject {label} already exists with a different name."
                        )
                    result.subjects_skipped.append(label)
                    continue

                db.add(
                    Subject(
                        name=subject.name,
                        code=subject.code,
                        branch_id=subject.branch_id,
                        semester_id=subject.semester_id,
                    )
                )
                result.subjects_created.append(label)

            db.commit()
        except Exception:
            db.rollback()
            raise

    return result


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Idempotently seed branches and subjects from a JSON file. "
            "Existing records are never updated or duplicated."
        )
    )
    parser.add_argument(
        "--file",
        type=Path,
        required=True,
        help="Path to the JSON catalogue file.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Run the catalogue seed command and return a process exit code."""
    args = _build_parser().parse_args(argv)

    try:
        payload = json.loads(args.file.read_text(encoding="utf-8"))
    except OSError as exc:
        print(f"Could not read seed file: {exc}", file=sys.stderr)
        return 1
    except json.JSONDecodeError as exc:
        print(f"Seed file is not valid JSON: {exc}", file=sys.stderr)
        return 1

    if not isinstance(payload, dict):
        print("Seed file must contain a JSON object.", file=sys.stderr)
        return 1

    try:
        result = seed_catalogue(payload, session_factory=SessionLocal)
    except CatalogueSeedError as exc:
        print(f"Catalogue seed failed: {exc}", file=sys.stderr)
        return 1
    except SQLAlchemyError:
        print("Catalogue seed failed: database error.", file=sys.stderr)
        return 1

    print(f"Branches created: {', '.join(result.branches_created) or 'none'}")
    print(f"Branches skipped: {', '.join(result.branches_skipped) or 'none'}")
    print(f"Subjects created: {', '.join(result.subjects_created) or 'none'}")
    print(f"Subjects skipped: {', '.join(result.subjects_skipped) or 'none'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
