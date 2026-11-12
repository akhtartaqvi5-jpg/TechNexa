"""Idempotent catalogue seeding tests."""

import json

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker

from app.database.base import Base
from app.models import Branch, Semester, Subject
from scripts import seed_catalogue as seed_module
from scripts.seed_catalogue import CatalogueSeedError, seed_catalogue

PAYLOAD = {
    "branches": [
        {"name": "Computer Science", "code": "CSE"},
    ],
    "subjects": [
        {
            "name": "Data Structures",
            "code": "CS201",
            "branch_code": "CSE",
            "semester": 3,
        }
    ],
}


@pytest.fixture()
def catalogue_session(tmp_path):
    engine = create_engine(
        f"sqlite:///{(tmp_path / 'catalogue.db').as_posix()}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    with factory() as db:
        db.add_all([Semester(number=number) for number in range(1, 9)])
        db.commit()

    yield factory

    engine.dispose()


def _count(factory, model) -> int:
    with factory() as db:
        return db.scalar(select(func.count()).select_from(model))


def test_seed_creates_branches_and_subjects(catalogue_session):
    result = seed_catalogue(PAYLOAD, catalogue_session)

    assert result.branches_created == ["CSE"]
    assert result.branches_skipped == []
    assert result.subjects_created == ["CSE:CS201"]
    assert result.subjects_skipped == []
    assert _count(catalogue_session, Branch) == 1
    assert _count(catalogue_session, Subject) == 1


def test_seed_is_idempotent(catalogue_session):
    first = seed_catalogue(PAYLOAD, catalogue_session)
    second = seed_catalogue(PAYLOAD, catalogue_session)

    assert first.branches_created == ["CSE"]
    assert first.subjects_created == ["CSE:CS201"]
    assert second.branches_created == []
    assert second.branches_skipped == ["CSE"]
    assert second.subjects_created == []
    assert second.subjects_skipped == ["CSE:CS201"]
    assert _count(catalogue_session, Branch) == 1
    assert _count(catalogue_session, Subject) == 1


def test_seed_rolls_back_when_a_semester_is_missing(catalogue_session):
    payload = {
        "branches": [{"name": "Mechanical Engineering", "code": "ME"}],
        "subjects": [
            {
                "name": "Thermodynamics",
                "code": "ME201",
                "branch_code": "ME",
                "semester": 99,
            }
        ],
    }

    with pytest.raises(CatalogueSeedError, match="semester 99"):
        seed_catalogue(payload, catalogue_session)

    assert _count(catalogue_session, Branch) == 0
    assert _count(catalogue_session, Subject) == 0


def test_seed_rejects_a_conflicting_branch_name(catalogue_session):
    seed_catalogue(PAYLOAD, catalogue_session)

    conflicting = {
        "branches": [{"name": "Computer Engineering", "code": "CSE"}],
        "subjects": [],
    }

    with pytest.raises(CatalogueSeedError, match="different name"):
        seed_catalogue(conflicting, catalogue_session)

    assert _count(catalogue_session, Branch) == 1


def test_seed_rejects_duplicate_subjects_in_the_file(catalogue_session):
    payload = {
        "branches": [{"name": "Computer Science", "code": "CSE"}],
        "subjects": [
            {
                "name": "Data Structures",
                "code": "CS201",
                "branch_code": "CSE",
                "semester": 3,
            },
            {
                "name": "Data Structures II",
                "code": "CS201",
                "branch_code": "CSE",
                "semester": 3,
            },
        ],
    }

    with pytest.raises(CatalogueSeedError, match="more than once"):
        seed_catalogue(payload, catalogue_session)

    assert _count(catalogue_session, Branch) == 0
    assert _count(catalogue_session, Subject) == 0


def test_main_reads_a_json_file(catalogue_session, tmp_path, monkeypatch):
    monkeypatch.setattr(seed_module, "SessionLocal", catalogue_session)

    seed_file = tmp_path / "catalogue.json"
    seed_file.write_text(json.dumps(PAYLOAD), encoding="utf-8")

    exit_code = seed_module.main(["--file", str(seed_file)])

    assert exit_code == 0
    assert _count(catalogue_session, Branch) == 1
    assert _count(catalogue_session, Subject) == 1
