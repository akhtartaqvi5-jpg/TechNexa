"""Extensible interface for local handwritten English recognition.

Phase 5A uses printed-text OCR only. TrOCR and comparable handwriting models
need PyTorch and a large pretrained model, which are not part of this
installation, so no handwriting model is enabled. The interface below lets a
future phase add one without changing the document-processing pipeline.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from PIL import Image


class HandwritingUnavailableError(Exception):
    """Raised when no local handwriting recognizer is configured."""


@dataclass(frozen=True)
class HandwritingResult:
    text: str
    confidence: float | None
    method: str


class HandwritingRecognizer(Protocol):
    """Contract for a future local handwriting engine."""

    def recognize(self, image: Image.Image) -> HandwritingResult:
        """Return recognized text, confidence, and the engine identifier."""


class UnavailableHandwritingRecognizer:
    """Explicit placeholder that never fabricates recognized text."""

    def recognize(self, _image: Image.Image) -> HandwritingResult:
        raise HandwritingUnavailableError(
            "Handwriting recognition is not enabled in Phase 5A. "
            "Install a compatible local model in a later phase."
        )


def get_handwriting_recognizer() -> HandwritingRecognizer:
    """Return the configured recognizer, which is unavailable in Phase 5A."""
    return UnavailableHandwritingRecognizer()
