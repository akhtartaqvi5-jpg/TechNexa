"""Interactive admin account provisioning.

Usage (from the backend/ directory, with the virtual environment active):

    python -m scripts.create_admin

The password is entered with ``getpass`` so it is not echoed or stored in
shell history. No admin password is hardcoded anywhere in the project.
"""

import getpass
import sys

from pydantic import ValidationError
from sqlalchemy import select

from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models import User
from app.schemas.auth import RegisterRequest


def _prompt_password() -> str:
    while True:
        password = getpass.getpass("Admin password: ")
        confirm = getpass.getpass("Confirm password: ")
        if password != confirm:
            print("Passwords do not match. Try again.")
            continue
        return password


def main() -> int:
    print("TechNexa — create admin account")
    name = input("Admin name: ")
    email = input("Admin email: ")
    password = _prompt_password()

    try:
        payload = RegisterRequest(name=name, email=email, password=password)
    except ValidationError as exc:
        print("Could not create the admin account:")
        for error in exc.errors():
            print(f"- {error['msg']}")
        return 1

    normalized_email = str(payload.email).strip().lower()

    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == normalized_email))
        if existing is not None:
            print("An account with this email already exists. No changes made.")
            return 1

        admin = User(
            name=payload.name,
            email=normalized_email,
            password_hash=hash_password(payload.password),
            role="admin",
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)

    print(f"Admin account created for {normalized_email} (id={admin.id}).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
