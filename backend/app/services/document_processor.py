"""Local page-level text extraction and OCR for uploaded documents.

The processor is intentionally self-contained: it reads only the stored file
belonging to a document row, writes page results, and updates processing
metadata. It never accepts a filesystem path from an API caller.

PyMuPDF is the primary PDF engine. Tesseract (through ``pytesseract``) is the
OCR engine. Both run locally and no document text is sent to a remote service.
"""

from __future__ import annotations

import logging
import re
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path
from threading import Lock

import fitz
import pytesseract
from PIL import Image, ImageOps

from app.core.config import settings
from app.database.base import utc_now
from app.database.connection import SessionLocal
from app.models import Document, DocumentPage
from app.services.document_storage import stored_file_path

logger = logging.getLogger(__name__)

PROCESSING_PENDING = "pending"
PROCESSING_PROCESSING = "processing"
PROCESSING_COMPLETED = "completed"
PROCESSING_FAILED = "failed"

PAGE_COMPLETED = "completed"
PAGE_NEEDS_REVIEW = "needs_review"
PAGE_FAILED = "failed"

METHOD_PDF_TEXT = "pdf_text"
METHOD_OCR = "ocr"
METHOD_NONE = "none"

PDF_MIME = "application/pdf"
IMAGE_MIMES = {"image/jpeg", "image/png"}

_WHITESPACE = re.compile(r"[ \t\f\v]+")
_EXCESS_NEWLINES = re.compile(r"\n{3,}")
_CONTROL_CHARACTERS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")

_OCR_AVAILABILITY_LOCK = Lock()
_OCR_AVAILABILITY: tuple[str | None, bool] | None = None

_EXECUTOR_LOCK = Lock()
_EXECUTOR: ThreadPoolExecutor | None = None
_INFLIGHT_LOCK = Lock()
_INFLIGHT: set[int] = set()


class ProcessingError(Exception):
    """A safe processing failure whose message can be shown to the user."""


class UnsupportedDocumentError(ProcessingError):
    """The stored file type cannot be processed."""


class ProcessingLimitError(ProcessingError):
    """A configured page or image limit was exceeded."""


class OcrUnavailableError(ProcessingError):
    """Tesseract is not installed or cannot be executed."""


@dataclass(frozen=True)
class PageExtraction:
    page_number: int
    extracted_text: str
    extraction_method: str
    confidence: float | None
    processing_status: str
    error_message: str | None


@dataclass(frozen=True)
class ExtractionBatch:
    pages: list[PageExtraction]
    source_page_count: int
    truncated: bool


def normalize_text(value: str) -> str:
    """Normalize whitespace while keeping paragraph and question line breaks."""
    text = value.replace("\r\n", "\n").replace("\r", "\n")
    text = _CONTROL_CHARACTERS.sub("", text)
    text = _WHITESPACE.sub(" ", text)
    text = "\n".join(line.strip() for line in text.split("\n"))
    text = _EXCESS_NEWLINES.sub("\n\n", text)
    return text.strip()


def is_meaningful_text(value: str) -> bool:
    """Reject whitespace-only or punctuation-only extraction output."""
    compact = "".join(character for character in value if not character.isspace())
    if len(compact) < settings.processing_min_text_chars:
        return False

    alphanumeric = sum(character.isalnum() for character in compact)
    if alphanumeric < 3:
        return False

    return alphanumeric / len(compact) >= 0.2


def _resolved_tesseract_cmd() -> str | None:
    if settings.tesseract_cmd:
        return settings.tesseract_cmd
    return shutil.which("tesseract")


def ocr_available() -> bool:
    """Return whether the local Tesseract executable can be invoked."""
    global _OCR_AVAILABILITY

    command = _resolved_tesseract_cmd()
    with _OCR_AVAILABILITY_LOCK:
        if _OCR_AVAILABILITY is not None and _OCR_AVAILABILITY[0] == command:
            return _OCR_AVAILABILITY[1]

        available = False
        if command:
            try:
                result = subprocess.run(
                    [command, "--version"],
                    capture_output=True,
                    timeout=5,
                    check=False,
                )
                available = result.returncode == 0
            except (OSError, subprocess.SubprocessError):
                available = False

        _OCR_AVAILABILITY = (command, available)
        return available


def _configure_tesseract() -> None:
    command = _resolved_tesseract_cmd()
    if command:
        pytesseract.pytesseract.tesseract_cmd = command


def _text_and_confidence(data: dict) -> tuple[str, float | None]:
    """Rebuild OCR text by line and average the available word confidences."""
    lines: dict[tuple[int, int, int], list[str]] = {}
    order: list[tuple[int, int, int]] = []
    confidences: list[float] = []

    for index, raw_word in enumerate(data.get("text", [])):
        word = str(raw_word).strip()
        confidence = data.get("conf", [])[index]
        try:
            numeric_confidence = float(confidence)
        except (TypeError, ValueError):
            numeric_confidence = -1.0

        if numeric_confidence >= 0:
            confidences.append(numeric_confidence)

        if not word:
            continue

        key = (
            int(data.get("block_num", [0] * (index + 1))[index]),
            int(data.get("par_num", [0] * (index + 1))[index]),
            int(data.get("line_num", [0] * (index + 1))[index]),
        )
        if key not in lines:
            lines[key] = []
            order.append(key)
        lines[key].append(word)

    text = "\n".join(" ".join(lines[key]) for key in order)
    average = round(sum(confidences) / len(confidences), 2) if confidences else None
    return text, average


def ocr_image(image: Image.Image, *, psm: int = 6) -> tuple[str, float | None]:
    """Run local Tesseract OCR on a Pillow image."""
    if not ocr_available():
        raise OcrUnavailableError(
            "OCR is unavailable. Install Tesseract-OCR and configure TESSERACT_CMD."
        )

    _configure_tesseract()
    try:
        data = pytesseract.image_to_data(
            image,
            lang=settings.ocr_language,
            config=f"--oem 3 --psm {psm}",
            output_type=pytesseract.Output.DICT,
            timeout=settings.processing_ocr_timeout_seconds,
        )
    except pytesseract.TesseractNotFoundError as exc:
        raise OcrUnavailableError(
            "OCR is unavailable. Install Tesseract-OCR and configure TESSERACT_CMD."
        ) from exc
    except RuntimeError as exc:
        if "timeout" in str(exc).lower():
            raise ProcessingError("OCR timed out for this page.") from exc
        raise ProcessingError("OCR could not read this page.") from exc
    except pytesseract.TesseractError as exc:
        raise ProcessingError("OCR could not read this page.") from exc

    text, confidence = _text_and_confidence(data)
    return normalize_text(text), confidence


def _page_from_ocr(
    image: Image.Image,
    *,
    page_number: int,
    psm: int,
) -> PageExtraction:
    try:
        text, confidence = ocr_image(image, psm=psm)
    except OcrUnavailableError as exc:
        return PageExtraction(
            page_number=page_number,
            extracted_text="",
            extraction_method=METHOD_OCR,
            confidence=None,
            processing_status=PAGE_FAILED,
            error_message=str(exc),
        )
    except ProcessingError as exc:
        return PageExtraction(
            page_number=page_number,
            extracted_text="",
            extraction_method=METHOD_OCR,
            confidence=None,
            processing_status=PAGE_FAILED,
            error_message=str(exc),
        )
    except Exception:
        logger.exception("Unexpected OCR failure on page %s", page_number)
        return PageExtraction(
            page_number=page_number,
            extracted_text="",
            extraction_method=METHOD_OCR,
            confidence=None,
            processing_status=PAGE_FAILED,
            error_message="OCR could not read this page.",
        )

    if not text:
        return PageExtraction(
            page_number=page_number,
            extracted_text="",
            extraction_method=METHOD_OCR,
            confidence=confidence,
            processing_status=PAGE_NEEDS_REVIEW,
            error_message="No text was recognized on this page.",
        )

    if (
        confidence is not None
        and confidence < settings.processing_ocr_min_confidence
    ):
        return PageExtraction(
            page_number=page_number,
            extracted_text=text,
            extraction_method=METHOD_OCR,
            confidence=confidence,
            processing_status=PAGE_NEEDS_REVIEW,
            error_message=(
                "OCR confidence is below the "
                f"{settings.processing_ocr_min_confidence:.0f}% review threshold."
            ),
        )

    return PageExtraction(
        page_number=page_number,
        extracted_text=text,
        extraction_method=METHOD_OCR,
        confidence=confidence,
        processing_status=PAGE_COMPLETED,
        error_message=None,
    )


def _render_pdf_page(page: fitz.Page) -> Image.Image:
    scale = settings.processing_ocr_dpi / 72
    width = int(page.rect.width * scale)
    height = int(page.rect.height * scale)

    if width <= 0 or height <= 0:
        raise ProcessingError("This PDF page has no renderable area.")
    if (
        width * height > settings.processing_max_image_pixels
        or max(width, height) > settings.processing_max_image_dimension
    ):
        raise ProcessingLimitError(
            "This PDF page is too large to render safely at the configured DPI."
        )

    pixmap = page.get_pixmap(
        matrix=fitz.Matrix(scale, scale),
        colorspace=fitz.csRGB,
        alpha=False,
    )
    if pixmap.width * pixmap.height > settings.processing_max_image_pixels:
        raise ProcessingLimitError(
            "This PDF page is too large to render safely at the configured DPI."
        )

    return Image.frombytes(
        "RGB",
        (pixmap.width, pixmap.height),
        pixmap.samples,
    )


def _extract_pdf(path: Path) -> ExtractionBatch:
    pages: list[PageExtraction] = []

    try:
        pdf = fitz.open(path)
    except Exception as exc:
        raise ProcessingError("The PDF could not be opened or is corrupted.") from exc

    try:
        source_page_count = pdf.page_count
        if source_page_count == 0:
            return ExtractionBatch(pages=[], source_page_count=0, truncated=False)

        limit = settings.processing_max_pages
        process_count = min(source_page_count, limit)

        for index in range(process_count):
            page_number = index + 1
            try:
                page = pdf.load_page(index)
                typed_text = normalize_text(page.get_text("text", sort=True))
            except Exception:
                logger.exception(
                    "Could not read PDF page %s of %s", page_number, path.name
                )
                pages.append(
                    PageExtraction(
                        page_number=page_number,
                        extracted_text="",
                        extraction_method=METHOD_PDF_TEXT,
                        confidence=None,
                        processing_status=PAGE_FAILED,
                        error_message="This PDF page could not be read.",
                    )
                )
                continue

            if is_meaningful_text(typed_text):
                pages.append(
                    PageExtraction(
                        page_number=page_number,
                        extracted_text=typed_text,
                        extraction_method=METHOD_PDF_TEXT,
                        confidence=None,
                        processing_status=PAGE_COMPLETED,
                        error_message=None,
                    )
                )
                continue

            try:
                image = _render_pdf_page(page)
            except ProcessingLimitError as exc:
                pages.append(
                    PageExtraction(
                        page_number=page_number,
                        extracted_text="",
                        extraction_method=METHOD_OCR,
                        confidence=None,
                        processing_status=PAGE_FAILED,
                        error_message=str(exc),
                    )
                )
                continue
            except Exception:
                logger.exception(
                    "Could not render PDF page %s of %s", page_number, path.name
                )
                pages.append(
                    PageExtraction(
                        page_number=page_number,
                        extracted_text="",
                        extraction_method=METHOD_OCR,
                        confidence=None,
                        processing_status=PAGE_FAILED,
                        error_message="This PDF page could not be rendered for OCR.",
                    )
                )
                continue

            pages.append(_page_from_ocr(image, page_number=page_number, psm=6))

        return ExtractionBatch(
            pages=pages,
            source_page_count=source_page_count,
            truncated=source_page_count > process_count,
        )
    finally:
        pdf.close()


def _extract_image(path: Path) -> ExtractionBatch:
    try:
        with Image.open(path) as source:
            width, height = source.size
            if (
                width * height > settings.processing_max_image_pixels
                or max(width, height) > settings.processing_max_image_dimension
            ):
                raise ProcessingLimitError(
                    "The image dimensions exceed the configured processing limit."
                )

            image = ImageOps.exif_transpose(source).convert("RGB")
            image.load()
    except ProcessingLimitError:
        raise
    except Exception as exc:
        raise ProcessingError("The image could not be opened or is corrupted.") from exc

    page = _page_from_ocr(image, page_number=1, psm=3)
    return ExtractionBatch(pages=[page], source_page_count=1, truncated=False)


def extract_document(path: Path, mime_type: str | None) -> ExtractionBatch:
    """Extract every supported page from a stored file."""
    suffix = path.suffix.lower()
    if mime_type == PDF_MIME or suffix == ".pdf":
        return _extract_pdf(path)
    if mime_type in IMAGE_MIMES or suffix in {".jpg", ".jpeg", ".png"}:
        return _extract_image(path)
    raise UnsupportedDocumentError(
        "This file type is not supported by the text extraction pipeline."
    )


def _safe_error_message(exc: Exception) -> str:
    if isinstance(exc, ProcessingError):
        return str(exc)
    if isinstance(exc, FileNotFoundError):
        return "The stored document file is unavailable."
    return "Text extraction failed. The file may be unreadable or unsupported."


def process_document(document_id: int) -> None:
    """Process one document and persist page-level extraction results."""
    with SessionLocal() as db:
        document = db.get(Document, document_id)
        if document is None:
            return

        document.processing_status = PROCESSING_PROCESSING
        document.processing_error = None
        db.commit()

    try:
        with SessionLocal() as db:
            document = db.get(Document, document_id)
            if document is None:
                return

            with stored_file_path(document.file_path) as path:
                batch = extract_document(path, document.mime_type)

            db.query(DocumentPage).filter(
                DocumentPage.document_id == document_id
            ).delete(synchronize_session=False)

            for page in batch.pages:
                db.add(
                    DocumentPage(
                        document_id=document_id,
                        page_number=page.page_number,
                        extracted_text=page.extracted_text,
                        extraction_method=page.extraction_method,
                        confidence=page.confidence,
                        processing_status=page.processing_status,
                        error_message=page.error_message,
                    )
                )

            readable_pages = [
                page
                for page in batch.pages
                if page.processing_status != PAGE_FAILED and page.extracted_text
            ]

            document.page_count = len(batch.pages)
            document.processed_at = utc_now()

            if not batch.pages:
                document.processing_status = PROCESSING_FAILED
                document.processing_error = "No pages were found in this document."
            elif not readable_pages:
                document.processing_status = PROCESSING_FAILED
                document.processing_error = (
                    "No readable text could be extracted from this document. "
                    "OCR may be unavailable, or the file may be image-only and unclear."
                )
            else:
                document.processing_status = PROCESSING_COMPLETED
                document.processing_error = None

            if batch.truncated:
                note = (
                    f"Only the first {len(batch.pages)} of "
                    f"{batch.source_page_count} pages were processed because the "
                    "configured page limit was reached."
                )
                document.processing_error = (
                    f"{document.processing_error} {note}".strip()
                    if document.processing_error
                    else note
                )

            db.commit()
    except Exception as exc:
        logger.exception(
            "Document processing failed for document_id=%s", document_id
        )
        with SessionLocal() as db:
            document = db.get(Document, document_id)
            if document is not None:
                document.processing_status = PROCESSING_FAILED
                document.processing_error = _safe_error_message(exc)
                document.processed_at = utc_now()
                db.commit()


def _executor() -> ThreadPoolExecutor:
    global _EXECUTOR
    with _EXECUTOR_LOCK:
        if _EXECUTOR is None:
            _EXECUTOR = ThreadPoolExecutor(
                max_workers=settings.processing_workers,
                thread_name_prefix="technexa-processing",
            )
        return _EXECUTOR


def _run_scheduled(document_id: int) -> None:
    try:
        process_document(document_id)
    finally:
        with _INFLIGHT_LOCK:
            _INFLIGHT.discard(document_id)


def schedule_document_processing(document_id: int) -> bool:
    """Queue one document unless it is already queued or processing.

    Returns ``True`` when a job was submitted. The in-process executor keeps
    this project free of Redis/Celery while still moving OCR out of the upload
    request.
    """
    if not settings.processing_enabled:
        return False

    with _INFLIGHT_LOCK:
        if document_id in _INFLIGHT:
            return False
        _INFLIGHT.add(document_id)

    try:
        _executor().submit(_run_scheduled, document_id)
    except RuntimeError:
        with _INFLIGHT_LOCK:
            _INFLIGHT.discard(document_id)
        return False

    return True


def recover_interrupted_documents() -> int:
    """Recover documents left in ``processing`` by an interrupted server.

    Stuck rows are reset to ``pending`` and pending rows are queued again.
    Returns the number of rows that had been stuck in ``processing``.
    """
    from sqlalchemy import select

    with SessionLocal() as db:
        stuck = list(
            db.scalars(
                select(Document).where(
                    Document.processing_status == PROCESSING_PROCESSING
                )
            ).all()
        )
        for document in stuck:
            document.processing_status = PROCESSING_PENDING
            document.processing_error = None

        pending_ids = list(
            db.scalars(
                select(Document.id).where(
                    Document.processing_status == PROCESSING_PENDING
                )
            ).all()
        )
        db.commit()

    for document_id in pending_ids:
        schedule_document_processing(document_id)

    if stuck:
        logger.info(
            "Recovered %s document(s) interrupted during processing.", len(stuck)
        )

    return len(stuck)


def shutdown_processing() -> None:
    """Stop accepting new background work during application shutdown."""
    global _EXECUTOR
    with _EXECUTOR_LOCK:
        executor = _EXECUTOR
        _EXECUTOR = None
    if executor is not None:
        executor.shutdown(wait=False, cancel_futures=False)


def pending_job_count() -> int:
    """Expose the number of queued/in-flight jobs for tests and diagnostics."""
    with _INFLIGHT_LOCK:
        return len(_INFLIGHT)
