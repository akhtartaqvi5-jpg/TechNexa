"""Document upload, public viewing, protected download, and library routes.

Visibility rules:

- Public: approved documents with ``shared`` or legacy ``public`` visibility.
- Guests in demo mode: inline preview only for approved sample documents.
- Authenticated students: approved shared downloads plus their own approved
  private documents.
- Owners: inline preview of their own pending, approved, or rejected uploads.
  Removed documents stay unavailable even to their owner.
- Administrators: any document, for moderation and system management.
- Pending, rejected, and removed documents are never public.
"""

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, get_optional_user
from app.api.document_serializers import (
    document_query,
    public_document_query,
    to_owner,
    to_public,
)
from app.core.config import settings
from app.core.demo import blocked_in_demo
from app.database.connection import get_db
from app.models import Document, DocumentPage, Subject, User
from app.schemas.documents import (
    DocumentListResponse,
    DocumentOwner,
    DocumentOwnerListResponse,
    DocumentProcessingStatus,
    DocumentPublic,
    DocumentType,
    ExtractedPage,
    ExtractedPageListResponse,
    ReprocessResponse,
)
from app.services.document_processor import (
    ocr_available,
    schedule_document_processing,
)
from app.services.document_storage import (
    UploadValidationError,
    build_storage_path,
    delete_stored_file,
    resolve_stored_file,
    store_upload,
    validate_upload,
)

router = APIRouter(prefix="/documents", tags=["Documents"])

PUBLIC_STATUS = "approved"
PUBLIC_VISIBILITIES = ("shared", "public")
ALLOWED_DOCUMENT_TYPES = {"pyq", "notes", "assignment", "other", "reference"}
ALLOWED_VISIBILITIES = {"shared", "private"}
MAX_DESCRIPTION_LENGTH = 2000


def _public_document_filters() -> list:
    return [
        Document.status == PUBLIC_STATUS,
        Document.visibility.in_(PUBLIC_VISIBILITIES),
    ]


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Document not found.",
    )


def _clean_optional(value: str | None, max_length: int, label: str) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if len(cleaned) > max_length:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"{label} must be {max_length} characters or fewer.",
        )
    return cleaned


def _validate_metadata(
    db: Session,
    *,
    title: str,
    branch_id: int,
    semester_id: int,
    subject_id: int,
    document_type: str,
    visibility: str,
    exam_year: int | None,
    unit: str | None,
    description: str | None,
) -> tuple[str, str, str, str | None, str | None, Subject]:
    cleaned_title = title.strip()
    if len(cleaned_title) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Title must be at least 2 characters long.",
        )
    if len(cleaned_title) > 255:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Title must be 255 characters or fewer.",
        )

    cleaned_type = document_type.strip().lower()
    if cleaned_type not in ALLOWED_DOCUMENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Document type must be PYQ, Notes, Assignment, or Other.",
        )

    cleaned_visibility = visibility.strip().lower()
    if cleaned_visibility not in ALLOWED_VISIBILITIES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Visibility must be Shared or Private.",
        )

    if exam_year is not None and not 1900 <= exam_year <= 2100:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Exam year must be between 1900 and 2100.",
        )

    if branch_id < 1 or semester_id < 1 or subject_id < 1:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Branch, semester, and subject are required.",
        )

    subject = db.scalar(
        select(Subject)
        .options(joinedload(Subject.branch), joinedload(Subject.semester))
        .where(Subject.id == subject_id)
    )
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Subject not found.",
        )
    if subject.branch_id != branch_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="The selected subject does not belong to the selected branch.",
        )
    if subject.semester_id != semester_id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="The selected subject does not belong to the selected semester.",
        )

    cleaned_unit = _clean_optional(unit, 50, "Unit")
    cleaned_description = _clean_optional(
        description, MAX_DESCRIPTION_LENGTH, "Description"
    )

    return (
        cleaned_title,
        cleaned_type,
        cleaned_visibility,
        cleaned_unit,
        cleaned_description,
        subject,
    )


def _can_view(document: Document, current_user: User | None) -> bool:
    if current_user is not None and current_user.role == "admin":
        return True
    if document.status == PUBLIC_STATUS and document.visibility in PUBLIC_VISIBILITIES:
        # Demo mode keeps public previews, but anonymous visitors may only
        # preview the image-baked sample documents. Normal mode is unchanged.
        if current_user is None and settings.demo_mode:
            return document.is_demo
        return True
    if current_user is not None and document.owner_id == current_user.id:
        # Owners may inspect their own upload while it is pending or rejected.
        # Removed documents remain unavailable, and this never grants access to
        # another student or to guests.
        return document.status != "removed"
    return False


def _can_download(document: Document, current_user: User | None) -> bool:
    if current_user is not None:
        if current_user.role == "admin":
            return True
        if (
            document.status == PUBLIC_STATUS
            and document.visibility in PUBLIC_VISIBILITIES
        ):
            return True
        return bool(
            document.visibility == "private"
            and document.status == PUBLIC_STATUS
            and document.owner_id == current_user.id
        )

    # Guests may download only the image-baked sample PYQs, and only while the
    # read-only demonstration is explicitly enabled. Every other document keeps
    # the normal sign-in requirement.
    return bool(
        settings.demo_mode
        and document.is_demo
        and document.status == PUBLIC_STATUS
        and document.visibility in PUBLIC_VISIBILITIES
    )


def _can_inspect_processing(document: Document, current_user: User) -> bool:
    """Extracted text is owner/admin-only, regardless of visibility or status."""
    return current_user.role == "admin" or document.owner_id == current_user.id


def _processing_status(document: Document, db: Session) -> DocumentProcessingStatus:
    counts = dict(
        db.execute(
            select(
                DocumentPage.processing_status,
                func.count(DocumentPage.id),
            )
            .where(DocumentPage.document_id == document.id)
            .group_by(DocumentPage.processing_status)
        ).all()
    )
    return DocumentProcessingStatus(
        document_id=document.id,
        processing_status=document.processing_status,
        processing_error=document.processing_error,
        processed_at=document.processed_at,
        page_count=document.page_count,
        pages_total=sum(counts.values()),
        pages_completed=counts.get("completed", 0),
        pages_needs_review=counts.get("needs_review", 0),
        pages_failed=counts.get("failed", 0),
        ocr_available=ocr_available(),
    )


def _file_response(document: Document, disposition: str) -> FileResponse:
    try:
        path = resolve_stored_file(document.file_path)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The document file is unavailable.",
        ) from None

    filename = document.original_filename or f"document-{document.id}"

    return FileResponse(
        path,
        media_type=document.mime_type or "application/octet-stream",
        filename=filename,
        content_disposition_type=disposition,
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.get(
    "",
    response_model=DocumentListResponse,
    summary="List approved shared document metadata",
)
def list_documents(
    branch_id: int | None = Query(default=None, ge=1),
    semester_id: int | None = Query(default=None, ge=1),
    subject_id: int | None = Query(default=None, ge=1),
    document_type: DocumentType | None = Query(default=None),
    exam_year: int | None = Query(default=None, ge=1900, le=2100),
    q: str | None = Query(default=None, min_length=1, max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> DocumentListResponse:
    conditions = _public_document_filters()
    needs_subject_join = branch_id is not None or semester_id is not None

    if subject_id is not None:
        conditions.append(Document.subject_id == subject_id)
    if document_type is not None:
        conditions.append(Document.document_type == document_type)
    if exam_year is not None:
        conditions.append(Document.exam_year == exam_year)
    if q is not None and q.strip():
        conditions.append(Document.title.ilike(f"%{q.strip()}%"))
    if branch_id is not None:
        conditions.append(Subject.branch_id == branch_id)
    if semester_id is not None:
        conditions.append(Subject.semester_id == semester_id)

    count_query = select(func.count(Document.id))
    list_query = public_document_query()

    if needs_subject_join:
        count_query = count_query.join(Document.subject)
        list_query = list_query.join(Document.subject)

    total = db.scalar(count_query.where(*conditions)) or 0

    documents = db.scalars(
        list_query.where(*conditions)
        .order_by(Document.uploaded_at.desc(), Document.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return DocumentListResponse(
        items=[to_public(document) for document in documents],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/upload",
    response_model=DocumentOwner,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a shared or private document",
    dependencies=[Depends(blocked_in_demo("Uploads"))],
)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(...),
    branch_id: int = Form(...),
    semester_id: int = Form(...),
    subject_id: int = Form(...),
    document_type: str = Form(...),
    visibility: str = Form(...),
    exam_year: int | None = Form(default=None),
    unit: str | None = Form(default=None),
    description: str | None = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOwner:
    (
        cleaned_title,
        cleaned_type,
        cleaned_visibility,
        cleaned_unit,
        cleaned_description,
        _subject,
    ) = _validate_metadata(
        db,
        title=title,
        branch_id=branch_id,
        semester_id=semester_id,
        subject_id=subject_id,
        document_type=document_type,
        visibility=visibility,
        exam_year=exam_year,
        unit=unit,
        description=description,
    )

    max_size = settings.max_upload_size_bytes
    try:
        data = await file.read(max_size + 1)
    finally:
        await file.close()

    if len(data) > max_size:
        limit_mb = max_size // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"The file is too large. The maximum upload size is {limit_mb} MB.",
        )

    try:
        validated = validate_upload(data, file.filename, file.content_type)
    except UploadValidationError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
        ) from None

    duplicate = db.scalar(
        select(Document.id).where(
            Document.owner_id == current_user.id,
            Document.sha256_hash == validated.sha256_hash,
            Document.status.not_in(("rejected", "removed")),
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This file has already been uploaded.",
        )

    relative_path = build_storage_path(cleaned_visibility, validated.extension)

    try:
        store_upload(relative_path, data)
    except OSError:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="The file could not be stored. Please try again.",
        ) from None

    document = Document(
        title=cleaned_title,
        document_type=cleaned_type,
        visibility=cleaned_visibility,
        status="pending" if cleaned_visibility == "shared" else "approved",
        file_path=relative_path,
        original_filename=validated.original_filename,
        mime_type=validated.mime_type,
        file_size=validated.size,
        sha256_hash=validated.sha256_hash,
        description=cleaned_description,
        unit=cleaned_unit,
        owner_id=current_user.id,
        subject_id=subject_id,
        exam_year=exam_year,
    )

    db.add(document)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        delete_stored_file(relative_path)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This document could not be saved.",
        ) from None

    document = db.scalar(document_query().where(Document.id == document.id))
    assert document is not None
    schedule_document_processing(document.id)
    return to_owner(document)


@router.get(
    "/my-uploads",
    response_model=DocumentOwnerListResponse,
    summary="List the current student's shared contributions",
    dependencies=[Depends(blocked_in_demo("Student contributions"))],
)
def my_uploads(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOwnerListResponse:
    conditions = [
        Document.owner_id == current_user.id,
        Document.visibility.in_(PUBLIC_VISIBILITIES),
    ]
    total = db.scalar(select(func.count(Document.id)).where(*conditions)) or 0
    documents = db.scalars(
        document_query()
        .where(*conditions)
        .order_by(Document.uploaded_at.desc(), Document.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return DocumentOwnerListResponse(
        items=[to_owner(document) for document in documents],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/my-library",
    response_model=DocumentOwnerListResponse,
    summary="List the current student's private library",
    dependencies=[Depends(blocked_in_demo("The private library"))],
)
def my_library(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOwnerListResponse:
    conditions = [
        Document.owner_id == current_user.id,
        Document.visibility == "private",
        Document.status != "removed",
    ]
    total = db.scalar(select(func.count(Document.id)).where(*conditions)) or 0
    documents = db.scalars(
        document_query()
        .where(*conditions)
        .order_by(Document.uploaded_at.desc(), Document.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return DocumentOwnerListResponse(
        items=[to_owner(document) for document in documents],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/{document_id}/processing-status",
    response_model=DocumentProcessingStatus,
    summary="Get extraction status for an owner or administrator",
    dependencies=[Depends(blocked_in_demo("Document processing"))],
)
def get_processing_status(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentProcessingStatus:
    document = db.scalar(document_query().where(Document.id == document_id))
    if document is None or not _can_inspect_processing(document, current_user):
        raise _not_found()

    return _processing_status(document, db)


@router.get(
    "/{document_id}/pages",
    response_model=ExtractedPageListResponse,
    summary="Read extracted page text for an owner or administrator",
    dependencies=[Depends(blocked_in_demo("Document processing"))],
)
def get_extracted_pages(
    document_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExtractedPageListResponse:
    document = db.scalar(document_query().where(Document.id == document_id))
    if document is None or not _can_inspect_processing(document, current_user):
        raise _not_found()

    conditions = [DocumentPage.document_id == document_id]
    total = db.scalar(
        select(func.count(DocumentPage.id)).where(*conditions)
    ) or 0
    pages = db.scalars(
        select(DocumentPage)
        .where(*conditions)
        .order_by(DocumentPage.page_number)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return ExtractedPageListResponse(
        document_id=document_id,
        items=[
            ExtractedPage(
                page_number=item.page_number,
                extracted_text=item.extracted_text,
                extraction_method=item.extraction_method,
                confidence=item.confidence,
                processing_status=item.processing_status,
                error_message=item.error_message,
            )
            for item in pages
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post(
    "/{document_id}/reprocess",
    response_model=ReprocessResponse,
    summary="Re-run extraction for an owner or administrator",
    dependencies=[Depends(blocked_in_demo("Document processing"))],
)
def reprocess_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReprocessResponse:
    document = db.scalar(document_query().where(Document.id == document_id))
    if document is None or not _can_inspect_processing(document, current_user):
        raise _not_found()

    if document.processing_status == "processing":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This document is already being processed.",
        )

    db.query(DocumentPage).filter(
        DocumentPage.document_id == document_id
    ).delete(synchronize_session=False)
    document.processing_status = "pending"
    document.processing_error = None
    document.processed_at = None
    document.page_count = None
    db.commit()
    db.refresh(document)

    queued = schedule_document_processing(document.id)
    return ReprocessResponse(
        **_processing_status(document, db).model_dump(),
        queued=queued,
    )


@router.get(
    "/{document_id}",
    response_model=DocumentPublic,
    summary="Get approved shared metadata for one document",
)
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
) -> DocumentPublic:
    document = db.scalar(
        public_document_query().where(
            Document.id == document_id,
            *_public_document_filters(),
        )
    )

    if document is None:
        raise _not_found()

    return to_public(document)


@router.get(
    "/{document_id}/details",
    response_model=DocumentOwner,
    summary="Get owner or admin metadata for one document",
    dependencies=[Depends(blocked_in_demo("Owner document details"))],
)
def get_document_details(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentOwner:
    document = db.scalar(document_query().where(Document.id == document_id))
    if document is None:
        raise _not_found()
    if current_user.role != "admin" and document.owner_id != current_user.id:
        raise _not_found()

    return to_owner(document)


@router.get(
    "/{document_id}/view",
    summary="View a document inline when the caller is authorized",
)
def view_document(
    document_id: int,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    document = db.scalar(document_query().where(Document.id == document_id))
    if document is None or not _can_view(document, current_user):
        raise _not_found()

    return _file_response(document, "inline")


@router.get(
    "/{document_id}/download",
    summary="Download an approved or owned document",
)
def download_document(
    document_id: int,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    # Outside demo mode, downloads keep the original sign-in requirement and
    # response. Only the read-only demonstration permits anonymous downloads,
    # and only for its own approved sample documents.
    if current_user is None and not settings.demo_mode:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    document = db.scalar(document_query().where(Document.id == document_id))
    if document is None or not _can_download(document, current_user):
        raise _not_found()

    return _file_response(document, "attachment")


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete one of the current student's private documents",
    dependencies=[Depends(blocked_in_demo("Document deletion"))],
)
def delete_private_document(
    document_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    document = db.scalar(document_query().where(Document.id == document_id))
    if document is None or document.owner_id != current_user.id:
        raise _not_found()

    if document.visibility != "private":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only private documents can be deleted here.",
        )

    document.status = "removed"
    document.moderation_reason = "Deleted by the owner."
    document.approved_at = None
    db.commit()

    delete_stored_file(document.file_path)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
