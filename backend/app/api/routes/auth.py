"""Registration, login, current-user, and logout endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.demo import blocked_in_demo
from app.core.security import (
    DUMMY_PASSWORD_HASH,
    create_access_token,
    hash_password,
    verify_password,
)
from app.database.connection import get_db
from app.models import User
from app.schemas.auth import LoginRequest, LoginResponse, RegisterRequest, UserPublic

router = APIRouter(prefix="/auth", tags=["Authentication"])

INVALID_CREDENTIALS_MESSAGE = "Invalid email or password."


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _invalid_credentials() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=INVALID_CREDENTIALS_MESSAGE,
        headers={"WWW-Authenticate": "Bearer"},
    )


@router.post(
    "/register",
    response_model=UserPublic,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new student account",
    dependencies=[Depends(blocked_in_demo("Student accounts"))],
)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> UserPublic:
    """Create a student account. Public registration can never choose a role."""
    email = _normalize_email(str(payload.email))

    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        name=payload.name,
        email=email,
        password_hash=hash_password(payload.password),
        role="student",
    )
    db.add(user)

    try:
        db.commit()
    except IntegrityError:
        # Handles the race between the check above and the unique constraint.
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from None

    db.refresh(user)
    return UserPublic.model_validate(user)


@router.post(
    "/login",
    response_model=LoginResponse,
    summary="Authenticate and receive a JWT access token",
    dependencies=[Depends(blocked_in_demo("Student accounts"))],
)
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db),
) -> LoginResponse:
    """Authenticate with email and password.

    Unknown emails and wrong passwords return the same generic error so the
    API does not reveal whether an account exists.
    """
    email = _normalize_email(str(payload.email))
    user = db.scalar(select(User).where(User.email == email))

    if user is None:
        # Perform a dummy verification to reduce timing differences.
        verify_password(payload.password, DUMMY_PASSWORD_HASH)
        raise _invalid_credentials()

    if not verify_password(payload.password, user.password_hash):
        raise _invalid_credentials()

    access_token, expires_in = create_access_token(
        subject=str(user.id),
        role=user.role,
    )

    return LoginResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=UserPublic.model_validate(user),
    )


@router.get(
    "/me",
    response_model=UserPublic,
    summary="Return the authenticated user's safe profile",
)
def read_current_user(
    current_user: User = Depends(get_current_user),
) -> UserPublic:
    return UserPublic.model_validate(current_user)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Log out of the current session",
)
def logout() -> Response:
    """Acknowledge logout for a stateless JWT setup.

    The client deletes its token. The backend does not keep a revocation list,
    so an already issued token remains valid until it expires. A future phase
    could add short-lived access tokens with refresh-token rotation or a
    server-side revocation store.
    """
    return Response(status_code=status.HTTP_204_NO_CONTENT)
