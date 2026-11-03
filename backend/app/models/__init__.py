"""SQLAlchemy models.

Importing this package registers every table on ``Base.metadata``.
"""

from app.models.academic import Branch, Semester, Subject
from app.models.document import (
    Document,
    DocumentChunk,
    DocumentModerationLog,
    DocumentPage,
)
from app.models.user import User

__all__ = [
    "Branch",
    "Document",
    "DocumentChunk",
    "DocumentModerationLog",
    "DocumentPage",
    "Semester",
    "Subject",
    "User",
]
