"""Generate the synthetic PDF bundle used by the free Render demonstration.

The bundle is intentionally small and obviously fake: every page is marked
"SAMPLE - NOT A REAL EXAMINATION PAPER". No real question papers or student
documents are used.

Usage (from backend/ with the virtual environment active):

    python -m scripts.generate_demo_files
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import fitz

DEMO_DIR = Path(__file__).resolve().parents[1] / "demo_data"
FILES_DIR = DEMO_DIR / "files"
PAGE_WIDTH = 595
PAGE_HEIGHT = 842
MARGIN = 56
SAMPLE_NOTICE = "SAMPLE - NOT A REAL EXAMINATION PAPER"


class DemoFileError(RuntimeError):
    """Raised when the demo bundle metadata cannot be turned into PDFs."""


def _read_json(path: Path) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except OSError as exc:
        raise DemoFileError(f"Could not read {path}: {exc}") from exc
    except json.JSONDecodeError as exc:
        raise DemoFileError(f"{path} is not valid JSON: {exc}") from exc

    if not isinstance(payload, dict):
        raise DemoFileError(f"{path} must contain a JSON object.")
    return payload


def _lookups(catalogue: dict[str, Any]) -> tuple[dict[str, str], dict[tuple[str, str], dict[str, Any]]]:
    branches = {
        str(branch["code"]): str(branch["name"])
        for branch in catalogue.get("branches", [])
        if isinstance(branch, dict) and "code" in branch and "name" in branch
    }
    subjects = {
        (str(subject["branch_code"]), str(subject["code"])): subject
        for subject in catalogue.get("subjects", [])
        if isinstance(subject, dict)
        and "branch_code" in subject
        and "code" in subject
    }
    return branches, subjects


def _page_texts(
    document: dict[str, Any],
    subject: dict[str, Any],
    branch_name: str,
) -> list[str]:
    title = str(document["title"])
    subject_name = str(subject["name"])
    subject_code = str(subject["code"])
    semester = int(subject["semester"])
    exam_year = int(document["exam_year"])

    header = (
        f"{title}\n\n"
        f"Branch: {branch_name}\n"
        f"Subject: {subject_name} ({subject_code})\n"
        f"Semester: {semester}\n"
        f"Exam year: {exam_year}\n"
        f"Maximum marks: 100    Time: 3 hours\n\n"
        f"{SAMPLE_NOTICE}\n\n"
        "This document contains generic placeholder questions created only to "
        "demonstrate browsing, preview, and download. It is not an actual "
        "university paper and must not be used for study or assessment.\n\n"
        "Instructions: Answer all questions. Figures and examples are "
        "illustrative only.\n"
    )

    first_page = header + (
        "\n"
        "1. Define the main terms introduced in Unit 1 and explain why they "
        "matter in this subject. (10 marks)\n\n"
        "2. Compare two common approaches covered in Unit 2, including one "
        "advantage and one limitation of each. (15 marks)\n\n"
        "3. Describe a worked example from Unit 3 in your own words. (15 marks)\n"
    )

    second_page = (
        f"{title} - continued\n"
        f"{SAMPLE_NOTICE}\n\n"
        "4. Draw a clearly labelled diagram for a process discussed in Unit 4. "
        "(20 marks)\n\n"
        "5. A short scenario is given in the tutorial. Explain how you would "
        "analyse it and state any assumptions. (20 marks)\n\n"
        "6. Write brief notes on any two topics from Unit 5. (20 marks)\n\n"
        "End of sample paper.\n"
    )

    return [first_page, second_page]


def generate_bundle() -> list[Path]:
    catalogue = _read_json(DEMO_DIR / "catalogue.json")
    documents = _read_json(DEMO_DIR / "documents.json")

    branches, subjects = _lookups(catalogue)
    entries = documents.get("documents")
    if not isinstance(entries, list) or not entries:
        raise DemoFileError('"documents" must be a non-empty JSON list.')

    FILES_DIR.mkdir(parents=True, exist_ok=True)
    generated: list[Path] = []

    for index, document in enumerate(entries):
        if not isinstance(document, dict):
            raise DemoFileError(f"documents[{index}] must be a JSON object.")

        branch_code = str(document["branch_code"])
        subject_code = str(document["subject_code"])
        branch_name = branches.get(branch_code)
        subject = subjects.get((branch_code, subject_code))

        if branch_name is None or subject is None:
            raise DemoFileError(
                f"documents[{index}] references an unknown subject "
                f"{branch_code}:{subject_code}."
            )

        output = FILES_DIR / str(document["file"])
        pdf = fitz.open()
        try:
            for page_text in _page_texts(document, subject, branch_name):
                page = pdf.new_page(width=PAGE_WIDTH, height=PAGE_HEIGHT)
                page.insert_text(
                    fitz.Point(MARGIN, PAGE_HEIGHT - MARGIN),
                    SAMPLE_NOTICE,
                    fontsize=9,
                    fontname="helv",
                    color=(0.55, 0.55, 0.55),
                )
                remaining = page.insert_textbox(
                    fitz.Rect(
                        MARGIN,
                        MARGIN,
                        PAGE_WIDTH - MARGIN,
                        PAGE_HEIGHT - MARGIN - 24,
                    ),
                    page_text,
                    fontsize=11,
                    fontname="helv",
                    lineheight=1.35,
                )
                if remaining < 0:
                    raise DemoFileError(
                        f"Sample text does not fit on a page for {output.name}."
                    )

            pdf.set_metadata(
                {
                    "title": str(document["title"]),
                    "author": "TechNexa demonstration",
                    "subject": f"{subject_code} synthetic sample paper",
                    "keywords": "sample, demonstration, not a real exam",
                    "creator": "TechNexa demo bundle generator",
                    "producer": "PyMuPDF",
                }
            )
            pdf.save(output, garbage=4, deflate=True)
        finally:
            pdf.close()

        generated.append(output)

    return generated


def main() -> int:
    try:
        generated = generate_bundle()
    except (DemoFileError, KeyError) as exc:
        print(f"Demo file generation failed: {exc}", file=sys.stderr)
        return 1

    for path in generated:
        print(f"Generated {path.relative_to(DEMO_DIR.parent)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
