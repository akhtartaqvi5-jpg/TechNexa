"""Shared protected file responses for stored documents.

Both the student-facing and administrator-facing routes serve the same bytes
from either storage backend, so the response construction lives here instead
of being duplicated.
"""

from urllib.parse import quote

from fastapi import HTTPException, Response, status

from app.models import Document
from app.services.document_storage import read_stored_file


def content_disposition(disposition: str, filename: str) -> str:
    """Build a Content-Disposition header compatible with ``FileResponse``.

    Starlette switches to RFC 5987 encoding when the filename is not plain
    ASCII. Double quotes are folded because they would terminate the quoted
    string early.
    """
    safe_name = filename.replace('"', "'")
    quoted = quote(safe_name)

    if quoted != safe_name:
        return f"{disposition}; filename*=utf-8''{quoted}"
    return f'{disposition}; filename="{safe_name}"'


def document_file_response(document: Document, disposition: str) -> Response:
    """Return the stored document bytes with safe download headers."""
    try:
        content = read_stored_file(document.file_path)
    except FileNotFoundError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The document file is unavailable.",
        ) from None

    filename = document.original_filename or f"document-{document.id}"

    return Response(
        content=content,
        media_type=document.mime_type or "application/octet-stream",
        headers={
            "Content-Disposition": content_disposition(disposition, filename),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )
