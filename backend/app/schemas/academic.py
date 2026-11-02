"""Pydantic schemas for the academic catalogue."""

import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

_BRANCH_CODE = re.compile(r"^[A-Z0-9][A-Z0-9-]{1,9}$")
_SUBJECT_CODE = re.compile(r"^[A-Z0-9][A-Z0-9-]{1,19}$")


def _clean_name(value: str) -> str:
    cleaned = value.strip()
    if len(cleaned) < 2:
        raise ValueError("Name must be at least 2 characters long.")
    return cleaned


def _clean_branch_code(value: str) -> str:
    cleaned = value.strip().upper()
    if not _BRANCH_CODE.fullmatch(cleaned):
        raise ValueError(
            "Branch code must be 2-10 characters using letters, numbers, or hyphens."
        )
    return cleaned


def _clean_subject_code(value: str) -> str:
    cleaned = value.strip().upper()
    if not _SUBJECT_CODE.fullmatch(cleaned):
        raise ValueError(
            "Subject code must be 2-20 characters using letters, numbers, or hyphens."
        )
    return cleaned


class BranchCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=2, max_length=100)
    code: str = Field(min_length=2, max_length=10)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _clean_name(value)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str) -> str:
        return _clean_branch_code(value)


class BranchUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=100)
    code: str | None = Field(default=None, min_length=2, max_length=10)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        return None if value is None else _clean_name(value)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str | None) -> str | None:
        return None if value is None else _clean_branch_code(value)

    @model_validator(mode="after")
    def validate_update(self) -> "BranchUpdate":
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update.")
        updates = self.model_dump(exclude_unset=True)
        if any(value is None for value in updates.values()):
            raise ValueError("Updated fields cannot be null.")
        return self


class BranchSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    code: str


class BranchPublic(BranchSummary):
    created_at: datetime


class SemesterCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    number: int = Field(ge=1, le=8)


class SemesterUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    number: int | None = Field(default=None, ge=1, le=8)

    @model_validator(mode="after")
    def validate_update(self) -> "SemesterUpdate":
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update.")
        if self.number is None:
            raise ValueError("Semester number cannot be null.")
        return self


class SemesterPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    number: int


class SubjectCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=2, max_length=150)
    code: str = Field(min_length=2, max_length=20)
    branch_id: int = Field(ge=1)
    semester_id: int = Field(ge=1)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _clean_name(value)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str) -> str:
        return _clean_subject_code(value)


class SubjectUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=150)
    code: str | None = Field(default=None, min_length=2, max_length=20)
    branch_id: int | None = Field(default=None, ge=1)
    semester_id: int | None = Field(default=None, ge=1)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        return None if value is None else _clean_name(value)

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str | None) -> str | None:
        return None if value is None else _clean_subject_code(value)

    @model_validator(mode="after")
    def validate_update(self) -> "SubjectUpdate":
        if not self.model_fields_set:
            raise ValueError("Provide at least one field to update.")
        updates = self.model_dump(exclude_unset=True)
        if any(value is None for value in updates.values()):
            raise ValueError("Updated fields cannot be null.")
        return self


class SubjectPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    code: str
    branch: BranchSummary
    semester: SemesterPublic


class SubjectListResponse(BaseModel):
    items: list[SubjectPublic]
    total: int
    page: int
    page_size: int
