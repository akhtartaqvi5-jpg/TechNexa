"""Ensure the standard semester records 1-8 exist.

Usage (from backend/ with the virtual environment active):

    python -m scripts.seed_semesters

The script is optional and idempotent. It creates only missing semester
numbers; it never creates branches, subjects, or documents, and it never
deletes or updates existing records.
"""

import sys

from sqlalchemy import select

from app.database.connection import SessionLocal
from app.models import Semester


def main() -> int:
    created: list[int] = []

    with SessionLocal() as db:
        existing = set(db.scalars(select(Semester.number)).all())

        for number in range(1, 9):
            if number not in existing:
                db.add(Semester(number=number))
                created.append(number)

        db.commit()

    if created:
        print(f"Created semesters: {', '.join(str(number) for number in created)}")
    else:
        print("Semesters 1-8 already exist. No changes made.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
