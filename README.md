# TechNexa

**Smarter Preparation. Stronger Engineering.**

TechNexa is a learning platform for engineering students. It brings previous
year question papers (PYQs), study notes, and a catalogue search over subject
names, subject codes, and document titles into one focused workspace. Future
phases explore full-text search over extracted text, handwriting recognition,
frequently-asked-question analysis, and grounded answer retrieval.

> **Project status: Phase 13 — Free read-only Render demonstration.**
> The project has a React frontend, a FastAPI backend, an initialized SQLite
> schema, student registration, JWT sign-in, role-based authorization, a
> browsable academic catalogue, safe public document metadata, admin-only
> catalogue management, secure PDF/image uploads, administrator moderation
> with pending, approved, rejected, and removed queues, public inline viewing,
> protected downloads, owner-only private libraries, paginated student and
> admin lists, URL-shareable repository and subject filters, and a local
> page-by-page text extraction and OCR pipeline.
> Semantic search over extracted text, handwriting recognition, and AI answer
> generation are intentionally **not** implemented yet.
>
> Phase 13 adds a **free-only, read-only demonstration** deployment target: a
> free Render Web Service and free Render Static Site with no persistent disk,
> no paid database, and all sample content baked into the backend image. Demo
> mode disables accounts, uploads, private libraries, moderation, and
> processing, and permits anonymous downloads of approved synthetic sample
> papers. See [Render deployment](#render-deployment). The demonstration has
> **not** been deployed from this repository; Docker runtime verification is
> still outstanding (Docker is unavailable in the development environment).

---

## Overview

Engineering students usually gather study material across chats, drives, and
photocopied notes. TechNexa aims to replace that scattered workflow with an
organized library and a clear catalogue search.

Available now:

- Previous Year Question Papers, organized by branch, semester, and subject.
- A study notes repository for notes, reference material, and revision sheets.
- Catalogue search over subject names, subject codes, and document titles, with
  links from homepage results to the full subject and repository lists.
- URL-shareable repository filters (branch, semester, subject, document type,
  exam year, title search, and page) plus URL-synced subject search and page.
- Secure PDF/JPG/PNG uploads with validation, hashing, and duplicate checks.
- Student accounts with personal private libraries.
- Paginated My Contributions, Private Library, and admin moderation lists.
- Admin moderation with pending, approved, rejected, and removed queues,
  approval, rejection, removal, and preserved history.
- Public inline viewing of approved shared documents, plus owner preview of
  the owner's own pending, approved, or rejected uploads.
- Protected downloads for signed-in students.
- Local page-level text extraction with PyMuPDF and Tesseract OCR for scanned
  PDFs and images, including confidence and review flags.

Planned for later phases:

- Full-text search across extracted page text.
- A locally runnable handwriting-recognition model for handwritten English.
- Frequently asked question analysis for exam-focused revision.
- Answer retrieval grounded in notes and trusted educational sources.

## Tech stack

| Layer      | Technology                              | Status    |
| ---------- | --------------------------------------- | --------- |
| Frontend   | React 19, TypeScript, Vite              | ✅ Phase 1 |
| Styling    | Tailwind CSS v4 (`@tailwindcss/vite`)   | ✅ Phase 1 |
| Routing    | React Router                            | ✅ Phase 3 |
| Linting    | Oxlint                                  | ✅ Phase 1 |
| Backend    | Python, FastAPI, Uvicorn, Pydantic      | ✅ Phase 2 |
| Database   | SQLAlchemy 2.x, SQLite                  | ✅ Phase 2 |
| Auth       | Argon2id (`argon2-cffi`), PyJWT         | ✅ Phase 3 |
| Validation | Pydantic, `email-validator`             | ✅ Phase 3 |
| Uploads    | `python-multipart`, SHA-256, MIME/integrity checks | ✅ Phase 4B |
| Extraction | PyMuPDF (`fitz`)                         | ✅ Phase 5A |
| OCR        | Tesseract 5 + `pytesseract`, Pillow      | ✅ Phase 5A |
| Testing    | pytest, httpx2                          | ✅ Phase 2 |
| Versioning | Git / GitHub-ready                      | ✅ Phase 1 |

## Project structure

```text
TechNexa/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py            # get_current_user, get_optional_user, require_admin
│   │   │   ├── document_serializers.py  # public/owner/admin document serializers
│   │   │   ├── routes/
│   │   │   │   ├── health.py      # /health and /health/database
│   │   │   │   ├── auth.py        # register, login, me, logout
│   │   │   │   ├── branches.py    # public branch listing/detail
│   │   │   │   ├── semesters.py   # public semester listing
│   │   │   │   ├── subjects.py    # public subject listing/detail
│   │   │   │   ├── documents.py   # upload, view, download, libraries
│   │   │   │   ├── admin.py       # minimal admin-only status endpoint
│   │   │   │   ├── admin_catalogue.py  # admin catalogue CRUD
│   │   │   │   └── admin_documents.py  # moderation, preview, history
│   │   │   └── router.py          # Aggregates API routers
│   │   ├── core/
│   │   │   ├── config.py          # Settings, CORS, JWT, upload limits
│   │   │   └── security.py        # Argon2 hashing and JWT helpers
│   │   ├── database/
│   │   │   ├── base.py            # Declarative base + init_db()
│   │   │   ├── connection.py      # Engine, session factory, get_db()
│   │   │   └── migrations.py      # Additive Phase 4A–5A SQLite upgrades
│   │   ├── models/
│   │   │   ├── user.py            # User
│   │   │   ├── academic.py        # Branch, Semester, Subject
│   │   │   └── document.py        # Document, DocumentPage, DocumentChunk, moderation log
│   │   ├── schemas/
│   │   │   ├── auth.py            # Auth request/response schemas
│   │   │   ├── academic.py        # Catalogue request/response schemas
│   │   │   └── documents.py       # Public, owner, admin, moderation, processing schemas
│   │   ├── services/
│   │   │   ├── document_storage.py   # Validation, hashing, private file storage
│   │   │   ├── document_processor.py # PyMuPDF/OCR pipeline, background jobs, recovery
│   │   │   └── handwriting.py        # Extensible handwriting interface (unavailable)
│   │   └── main.py                # FastAPI app, CORS, startup recovery
│   ├── scripts/
│   │   ├── create_admin.py        # Interactive admin provisioning
│   │   └── seed_semesters.py      # Optional idempotent semesters 1–8
│   ├── tests/
│   │   ├── conftest.py            # Isolated temporary database and uploads
│   │   ├── test_health.py         # Health regression tests
│   │   ├── test_auth.py           # Auth, token, and role tests
│   │   ├── test_catalogue.py      # Catalogue, authorization, visibility
│   │   ├── test_config.py         # CORS configuration parsing and middleware
│   │   ├── test_documents.py      # Uploads, moderation, permissions
│   │   └── test_processing.py     # Extraction, OCR, lifecycle, permissions
│   ├── data/                      # Created automatically; holds technexa.db
│   ├── uploads/                   # Private shared/ and private/ file storage
│   ├── .env.example
│   ├── pytest.ini
│   ├── requirements.txt
│   └── requirements-dev.txt
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── robots.txt
│   ├── src/
│   │   ├── assets/                # Future images and static assets
│   │   ├── components/            # Navbar, DocumentPreview, processing panel…
│   │   ├── context/               # AuthProvider and auth context
│   │   ├── hooks/                 # useAuth, useBackendHealth, useApiQuery
│   │   ├── layouts/               # MainLayout, AuthLayout
│   │   ├── pages/                 # Home, auth, catalogue, upload, moderation…
│   │   ├── services/              # http, authApi, catalogueApi, documentsApi
│   │   ├── types/                 # Shared TypeScript types
│   │   ├── utils/                 # Validation, redirect, formatting helpers
│   │   ├── App.css
│   │   ├── App.tsx                # Routes
│   │   ├── index.css
│   │   └── main.tsx               # BrowserRouter + AuthProvider
│   ├── index.html
│   ├── package.json
│   ├── tsconfig*.json
│   └── vite.config.ts
├── .gitignore
└── README.md
```

## Prerequisites

- [Node.js](https://nodejs.org/) **20.19+** (verified with Node 24)
- npm 10+ (verified with npm 11)
- [Python](https://www.python.org/) **3.11+** (verified with Python 3.14.7)
- [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki) **5.x** for
  scanned PDFs and images (optional for typed PDFs, required for OCR)
- Git (optional, for version control)

## Backend setup

All commands below are for **Windows PowerShell** and start from the project
root.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Install Tesseract for OCR. The verified Windows package is maintained by
UB Mannheim:

```powershell
winget install --id UB-Mannheim.TesseractOCR -e --accept-source-agreements --accept-package-agreements
```

The installer may not add Tesseract to `PATH`. TechNexa checks the common
Windows install folders automatically, including:

```text
C:\Program Files\Tesseract-OCR\tesseract.exe
C:\Program Files (x86)\Tesseract-OCR\tesseract.exe
%LOCALAPPDATA%\Programs\Tesseract-OCR\tesseract.exe
```

Verify the executable directly:

```powershell
& "C:\Program Files\Tesseract-OCR\tesseract.exe" --version
```

If Tesseract is installed elsewhere, set `TESSERACT_CMD` in `backend/.env` to
the full path of `tesseract.exe`. Typed PDF text extraction works without
Tesseract; scanned pages and image uploads will be marked as failed or needing
review when OCR is unavailable.

Generate a random JWT secret and paste it into `backend/.env` as
`JWT_SECRET_KEY`:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Then start the API:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The API runs at:

- API root: `http://127.0.0.1:8000`
- Swagger UI: `http://127.0.0.1:8000/docs`
- OpenAPI schema: `http://127.0.0.1:8000/openapi.json`

### If activation is blocked by PowerShell

If `.\.venv\Scripts\Activate.ps1` cannot be loaded because script execution is
disabled, either allow locally signed scripts:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

or skip activation and call the virtual environment's Python directly:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The same applies to npm: use `npm.cmd` if `npm.ps1` is blocked.

## Environment variables

`backend/.env` is git-ignored. `backend/.env.example` documents every setting.

| Variable                     | Required        | Default   | Purpose                                      |
| ---------------------------- | --------------- | --------- | -------------------------------------------- |
| `APP_ENV`                    | No              | development | `development` or `production`.             |
| `CORS_ORIGINS`               | Production yes  | localhost | Comma-separated exact frontend origins.      |
| `JWT_SECRET_KEY`             | Production yes  | —         | Random signing secret, at least 32 chars.    |
| `ACCESS_TOKEN_EXPIRE_MINUTES`| No              | 60        | Access-token lifetime, 5–1440 minutes.       |
| `DATABASE_URL`               | No              | SQLite    | Database location. Accepts SQLite or a hosted Postgres URI (`postgres://` and `postgresql://` are normalised to the psycopg driver). |
| `MAX_UPLOAD_SIZE_MB`         | No              | 10        | Maximum upload size, 1–100 MB.               |
| `UPLOADS_DIR`                | No              | `backend/uploads` | Private upload root, outside public static files. Ignored when `STORAGE_BACKEND=database`. |
| `STORAGE_BACKEND`            | No              | `local`   | `local` writes uploads to `UPLOADS_DIR`; `database` stores them in Postgres, for hosts without a persistent disk. |
| `SEED_CATALOGUE`             | No              | `false`   | Seed branches, subjects and semesters 1–8 on startup when the tables are empty. |
| `SEED_CATALOGUE_FILE`        | No              | `backend/demo_data/catalogue.json` | JSON catalogue used by `SEED_CATALOGUE`. |
| `ADMIN_EMAIL`                | No              | —         | Create (or promote) this account as an administrator on startup. Requires `ADMIN_PASSWORD`. |
| `ADMIN_PASSWORD`             | No              | —         | Password for the bootstrap administrator, at least 8 characters. |
| `ADMIN_NAME`                 | No              | `TechNexa Admin` | Display name for the bootstrap administrator. |
| `DEMO_MODE`                  | No              | `false`   | Enable the read-only demonstration. Forces processing off and requires explicit non-default `DATABASE_URL` and `UPLOADS_DIR`. |
| `DEMO_DATA_DIR`              | No              | `backend/demo_data` | Image-baked sample catalogue and PDFs used to seed demo mode. |
| `PROCESSING_ENABLED`         | No              | `true`    | Enable background text extraction.            |
| `PROCESSING_WORKERS`         | No              | 1         | Concurrent processing workers, 1–4.           |
| `PROCESSING_MAX_PAGES`       | No              | 100       | Maximum PDF pages processed, 1–500.           |
| `PROCESSING_MIN_TEXT_CHARS`  | No              | 20        | Minimum typed text before OCR fallback.       |
| `PROCESSING_OCR_DPI`         | No              | 200       | PDF render resolution for OCR, 100–400 DPI.   |
| `PROCESSING_OCR_MIN_CONFIDENCE` | No           | 55        | Review threshold for OCR confidence, 0–100.   |
| `PROCESSING_OCR_TIMEOUT_SECONDS` | No          | 60        | Per-page OCR timeout, 5–600 seconds.          |
| `PROCESSING_MAX_IMAGE_PIXELS` | No             | 40000000  | Image/render pixel safety limit.              |
| `PROCESSING_MAX_IMAGE_DIMENSION` | No          | 10000     | Maximum image width or height in pixels.      |
| `OCR_LANGUAGE`               | No              | `eng`     | Tesseract language data to load.              |
| `TESSERACT_CMD`              | No              | auto-detect | Full path to `tesseract.exe`.               |

In development, leaving `JWT_SECRET_KEY` empty uses an ephemeral random secret
and logs a warning; existing sessions end when the server restarts. With
`APP_ENV=production`, startup fails if the secret is missing, shorter than 32
characters, or a known placeholder value.

`CORS_ORIGINS` accepts a comma-separated list of exact origins such as
`https://app.example.edu,https://admin.example.edu`. When unset in development,
the API allows `http://localhost:5173` and `http://127.0.0.1:5173`. With
`APP_ENV=production`, `CORS_ORIGINS` must be set explicitly. Wildcards,
credentials, paths, queries, and fragments are rejected.

## API endpoints

| Method | Path                   | Auth        | Purpose                                      |
| ------ | ---------------------- | ----------- | -------------------------------------------- |
| GET    | `/api/health`          | Public      | Confirm that the backend is running.         |
| GET    | `/api/health/database` | Public      | Confirm that the SQLite connection works.    |
| POST   | `/api/auth/register`   | Public      | Create a student account.                    |
| POST   | `/api/auth/login`      | Public      | Authenticate and receive a JWT.              |
| GET    | `/api/auth/me`         | Bearer JWT  | Return the authenticated user's safe profile.|
| POST   | `/api/auth/logout`     | Public      | Acknowledge client-side logout (`204`).      |
| GET    | `/api/branches`        | Public      | List engineering branches.                   |
| GET    | `/api/branches/{id}`   | Public      | Get one branch.                              |
| GET    | `/api/semesters`       | Public      | List configured semesters.                   |
| GET    | `/api/subjects`        | Public      | List subjects with filters and pagination.   |
| GET    | `/api/subjects/{id}`   | Public      | Get one subject with branch and semester.    |
| GET    | `/api/documents`       | Public      | List approved shared document metadata.      |
| GET    | `/api/documents/{id}`  | Public      | Get one approved shared document.            |
| GET    | `/api/documents/{id}/view` | Public/owner/admin | Inline view when authorized.        |
| GET    | `/api/documents/{id}/download` | Student JWT | Protected download of approved/owned files. |
| POST   | `/api/documents/upload`| Student JWT | Upload a shared or private document.         |
| GET    | `/api/documents/my-uploads` | Student JWT | List the caller's shared contributions. |
| GET    | `/api/documents/my-library` | Student JWT | List the caller's private library.      |
| GET    | `/api/documents/{id}/details` | Student JWT | Owner/admin metadata for one document. |
| GET    | `/api/documents/{id}/processing-status` | Owner/admin JWT | Extraction status and page counts. |
| GET    | `/api/documents/{id}/pages` | Owner/admin JWT | Paginated extracted page text. |
| POST   | `/api/documents/{id}/reprocess` | Owner/admin JWT | Queue extraction again and replace pages. |
| DELETE | `/api/documents/{id}`  | Student JWT | Soft-delete an owned private document.       |
| GET    | `/api/admin/status`    | Admin JWT   | Minimal admin-only authorization probe.      |

Admin catalogue management (all require an admin Bearer JWT):

| Method | Path                              | Purpose                              |
| ------ | --------------------------------- | ------------------------------------ |
| POST   | `/api/admin/branches`             | Create a branch.                     |
| PATCH  | `/api/admin/branches/{id}`        | Update a branch name or code.        |
| DELETE | `/api/admin/branches/{id}`        | Delete an unreferenced branch.       |
| POST   | `/api/admin/semesters`            | Create a semester (1–8).             |
| PATCH  | `/api/admin/semesters/{id}`       | Update a semester number.            |
| DELETE | `/api/admin/semesters/{id}`       | Delete an unreferenced semester.     |
| POST   | `/api/admin/subjects`             | Create a subject.                    |
| PATCH  | `/api/admin/subjects/{id}`        | Update a subject.                    |
| DELETE | `/api/admin/subjects/{id}`        | Delete a subject with no documents.  |

Admin document moderation (all require an admin Bearer JWT):

| Method | Path                                             | Purpose                                   |
| ------ | ------------------------------------------------ | ----------------------------------------- |
| GET    | `/api/admin/documents`                           | List documents with status/visibility filters. |
| GET    | `/api/admin/documents/pending`                   | List shared uploads awaiting review.      |
| GET    | `/api/admin/documents/{id}`                      | Get admin metadata for one document.      |
| GET    | `/api/admin/documents/{id}/preview`              | Safely preview any submitted file inline. |
| POST   | `/api/admin/documents/{id}/approve`              | Approve a pending shared document.        |
| POST   | `/api/admin/documents/{id}/reject`               | Reject with a mandatory reason.           |
| POST   | `/api/admin/documents/{id}/remove`               | Remove an approved document with a reason.|
| GET    | `/api/admin/documents/{id}/moderation-history`   | Read the preserved moderation history.    |

`/api/subjects` accepts `branch_id`, `semester_id`, `q`, `page`, and
`page_size`. `/api/documents` accepts `branch_id`, `semester_id`, `subject_id`,
`document_type`, `exam_year`, `q`, `page`, and `page_size`. List responses use
the shape `{"items": [...], "total": 0, "page": 1, "page_size": 20}`.

The repository and subject pages keep their search, filters, and current page
in the URL. Refreshing, using browser back/forward, or sharing the URL restores
the same view. Invalid URL parameters fall back to safe defaults.

### Catalogue and repository behaviour

- Public catalogue endpoints need no authentication.
- Subject codes are unique within a branch; branch names/codes and semester
  numbers are unique across the catalogue.
- Deleting a branch or semester with subjects, or a subject with documents,
  returns `409 Conflict` with a clear message.
- Public document responses include only safe metadata: title, type,
  visibility, status, exam year, upload date, and subject/branch/semester
  summaries. `file_path` and `owner_id` are never returned.
- Only documents with `status="approved"` **and** visibility `shared` or
  `public` appear publicly. Pending, rejected, removed, and private documents
  return `404` on the public detail endpoint.

### Upload, moderation, and permission rules

- **Allowed files:** PDF (`.pdf`, `application/pdf`), JPEG (`.jpg`/`.jpeg`,
  `image/jpeg`), and PNG (`.png`, `image/png`). Extension, declared MIME type,
  and file signature must agree.
- **Validation:** filename sanitization rejects path separators, control
  characters, `.`/`..`, and names over 255 characters. PDFs must start with
  `%PDF-` and contain `%%EOF`; JPEGs must start with `FF D8 FF` and end with
  `FF D9`; PNGs must start with the PNG signature and contain `IEND`.
- **Size limit:** `MAX_UPLOAD_SIZE_MB` (default 10 MB, configurable 1–100).
- **Hashing and duplicates:** every file is SHA-256 hashed. A student cannot
  upload the same bytes twice while a non-rejected, non-removed copy exists.
- **Storage:** files are written under `backend/uploads/shared/` or
  `backend/uploads/private/` with UUID-generated names. The original filename
  is metadata only. Uploads are never exposed as public static files.
- **Shared uploads** start as `pending` and are excluded from the public
  repository until an administrator approves them.
- **Private uploads** are immediately `approved` for the owner and are excluded
  from shared moderation and all public listings.
- **Public viewing:** guests may view approved shared PDFs/images inline through
  `GET /api/documents/{id}/view`. An authenticated owner may also preview their
  own pending, approved, or rejected upload through the same endpoint. Removed
  documents and every other pending, rejected, private, or removed file return
  `404`.
- **Downloads:** `GET /api/documents/{id}/download` always requires a valid
  student or admin token. Guests receive `401`; the frontend redirects them to
  login and returns them to the original page afterwards. Owner preview does not
  change the download policy: pending and rejected uploads are not downloadable.
- **Private access:** only the owner or an administrator may view, preview, or
  download a private document. Other students receive `404` even if they guess
  the document ID.
- **Moderation:** approving records the approver and timestamp. Rejection and
  removal require a 3–500 character reason. Every action is appended to
  `document_moderation_logs`; history is never overwritten. The admin interface
  exposes pending, approved, rejected, and removed queues with pagination.
- **Owner deletion:** only a private document can be soft-deleted by its owner.
  The file is removed from disk, the row is retained with `status="removed"`,
  and the reason is set to `Deleted by the owner.`
- **Response safety:** public responses omit `file_path`, `sha256_hash`,
  `file_size`, `owner_id`, and moderation reasons. Owner/admin responses include
  only the fields needed for management.

### Document processing and OCR

The Phase 5A pipeline is implemented in
`backend/app/services/document_processor.py`:

1. Uploads are validated and stored by the existing Phase 4B flow, then a
   `document_pages` record set is queued for extraction. The HTTP upload request
   never waits for OCR.
2. A small in-process `ThreadPoolExecutor` (default one worker) processes one
   document at a time. No Redis, Celery, or external queue is required.
3. The stored file is resolved only through `resolve_stored_file()`; callers
   never supply filesystem paths.
4. PDFs are opened with PyMuPDF. Every page is processed independently and
   keeps its original 1-based page number.
5. Selectable PDF text is normalized (line endings, repeated spaces, control
   characters) while paragraph and question line breaks are preserved.
6. Pages with too little meaningful typed text are rendered at
   `PROCESSING_OCR_DPI` and passed to local Tesseract OCR. JPG/JPEG and PNG
   uploads are OCR'd directly with EXIF orientation applied.
7. Page rows store the text, extraction method (`pdf_text`, `ocr`, or `none`),
   average OCR confidence, page status, and a safe review/error message.
8. Document metadata stores `processing_status`, `processing_error`,
   `processed_at`, and `page_count`.

Processing statuses:

| Status       | Meaning                                                        |
| ------------ | -------------------------------------------------------------- |
| `pending`    | Queued for extraction, not started yet.                         |
| `processing` | A worker is reading pages and/or running OCR.                   |
| `completed`  | Extraction finished; individual pages may still need review.    |
| `failed`     | No usable text could be extracted, or the file could not be read. |

Page statuses are `completed`, `needs_review`, and `failed`. A page is marked
`needs_review` when OCR returns no text or its average confidence is below
`PROCESSING_OCR_MIN_CONFIDENCE`. It is marked `failed` when the page cannot be
read, rendered, or OCR'd. The processor never invents replacement text.

Operational behaviour:

- **Limits:** `PROCESSING_MAX_PAGES`, `PROCESSING_OCR_DPI`,
  `PROCESSING_OCR_TIMEOUT_SECONDS`, `PROCESSING_MAX_IMAGE_PIXELS`, and
  `PROCESSING_MAX_IMAGE_DIMENSION` bound work and memory. PDFs longer than the
  page limit are processed up to the limit and the document records a safe note.
- **Failures:** exceptions are logged without extracted text or storage paths.
  The document becomes `failed` with a user-safe message instead of crashing the
  API.
- **Restart recovery:** on startup, rows left in `processing` are reset to
  `pending` and pending documents are queued again.
- **Duplicate prevention:** an in-flight set prevents the same document from
  being queued twice. Reprocessing is rejected with `409` while a document is
  actively processing.
- **Reprocessing:** `POST /api/documents/{id}/reprocess` deletes the old page
  rows, resets metadata to `pending`, and queues the document again. The unique
  `(document_id, page_number)` constraint guarantees no duplicate pages.
- **Original files:** the uploaded file is never modified or re-written.

Privacy rules for extracted text:

- Extracted text is **never** included in public document metadata or listings.
- Guests receive `401` from all processing endpoints, even for approved shared
  documents.
- Only the document owner or an administrator may read status or page text.
- Another student receives `404`, whether the document is private, pending,
  approved, rejected, or removed.
- Pending, rejected, and removed shared documents remain inaccessible publicly.
- Approved shared documents keep their existing public viewing and download
  rules; extracted text remains owner/admin-only.
- Private documents are never added to a public search index in this phase.

Handwriting recognition is **not enabled**. Tesseract recognizes printed text,
not handwriting, and the pipeline does not treat the two as equivalent. A
future local model (for example TrOCR) would require PyTorch and a large
pretrained checkpoint; that was not added to this installation.
`backend/app/services/handwriting.py` defines an explicit
`HandwritingRecognizer` interface and an `UnavailableHandwritingRecognizer`
that raises a clear error instead of fabricating text.

Known processing limitations:

- English printed text only; other languages need additional Tesseract data.
- Handwriting, equations, complex tables, diagrams, and low-resolution scans
  may be empty, inaccurate, or marked `needs_review`.
- OCR quality depends on scan resolution, contrast, skew, and font.
- The in-process worker queue is intentionally small and resets on restart;
  it is suitable for a college project, not a multi-server deployment.
- PDF page rendering is capped by the configured pixel and page limits.

### Register

```http
POST /api/auth/register
Content-Type: application/json

{
  "name": "Aarav Sharma",
  "email": "Aarav@College.edu",
  "password": "TechNexa123"
}
```

`201 Created`:

```json
{
  "id": 1,
  "name": "Aarav Sharma",
  "email": "aarav@college.edu",
  "role": "student",
  "created_at": "2026-11-02T17:23:39.906791"
}
```

- Email is trimmed and lowercased.
- Duplicate email returns `409` with
  `{"detail": "An account with this email already exists."}`.
- The role is always `student`; sending a `role` field returns `422`.
- Password rules: 8–128 characters, at least one letter and one number.

### Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "aarav@college.edu",
  "password": "TechNexa123"
}
```

`200 OK`:

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": {
    "id": 1,
    "name": "Aarav Sharma",
    "email": "aarav@college.edu",
    "role": "student",
    "created_at": "2026-11-02T17:23:39.906791"
  }
}
```

Wrong password and unknown email both return `401` with the same generic
message: `{"detail": "Invalid email or password."}`.

### Current user

```http
GET /api/auth/me
Authorization: Bearer <access_token>
```

`200 OK` returns the safe profile shown above. Missing, invalid, or expired
tokens return `401`.

### Logout

```http
POST /api/auth/logout
Authorization: Bearer <access_token>
```

`204 No Content`. Because JWTs are stateless, the backend does not keep a
revocation list. The client deletes its token; an already issued token remains
valid until it expires. See the token strategy below.

### Admin probe

```http
GET /api/admin/status
Authorization: Bearer <admin_access_token>
```

`200 OK`: `{"status": "ok", "message": "Admin access granted."}`. A student
token receives `403 Admin access required.` This is an authorization test
endpoint, not the Phase 4 admin dashboard.

### Health regression

```json
{
  "status": "ok",
  "service": "TechNexa API",
  "version": "0.6.0",
  "message": "TechNexa backend is running."
}
```

## Authentication and token strategy

- **Passwords:** hashed with Argon2id through `argon2-cffi` using the library's
  secure defaults. Plain-text passwords are never stored or logged.
- **Tokens:** signed with HS256 using `JWT_SECRET_KEY`. Claims are `sub` (user
  id), `role`, `type` (`access`), `iat`, `exp`, and `jti`. Lifetime defaults to
  60 minutes.
- **Validation:** the backend verifies the signature, expiry, required claims,
  token type, and that the user still exists. Authorization uses the **database**
  role, not the role claim, so a stale token cannot keep elevated access after a
  role change.
- **Client storage:** the frontend stores the access token in `sessionStorage`
  under `technexa.auth.session` and sends it in the `Authorization: Bearer`
  header. Passwords are never stored in the browser. Tokens never appear in
  URLs.
- **Logout:** the client calls `/api/auth/logout` (best effort), then deletes the
  token and clears authentication state. This is a client-side logout, not
  server-side revocation.
- **Expiry:** the frontend schedules a local logout at token expiry and also
  clears the session when any authenticated request returns `401`. A session is
  re-verified with `GET /api/auth/me` on page load.
- **CSRF:** no CSRF token is required because the API does not use cookies for
  authentication. CORS allows only the exact origins configured in
  `CORS_ORIGINS`; development defaults to the local Vite origins.

**Trade-off:** `sessionStorage` is readable by JavaScript, so a successful XSS
attack could steal the token. An HttpOnly `Secure` `SameSite` cookie would reduce
that exposure, but the local frontend (`localhost:5173`) and API
(`127.0.0.1:8000`) are different origins in this demo, making a cookie setup
unreliable without a same-origin proxy or HTTPS. This choice is documented
rather than hidden. A production phase should use short-lived access tokens
with refresh-token rotation and an HttpOnly cookie or a revocation store.

## Roles and admin provisioning

Two roles are supported: `student` and `admin`.

- Public registration always creates a `student`; there is no public admin
  signup endpoint and the register schema rejects a `role` field.
- Admins are created only through an interactive maintenance script. It reads
  the password with `getpass`, so the password is not echoed or stored in shell
  history. No admin password is hardcoded anywhere.

From `backend/` with the virtual environment active:

```powershell
python -m scripts.create_admin
```

The script prompts for name, email, and password (twice), applies the same
validation as registration, lowercases the email, rejects duplicates, and
creates the account with `role="admin"`.

Reusable dependencies live in `backend/app/api/deps.py`:
`get_current_user` resolves the Bearer token and `require_admin` enforces the
stored role.

## Security protections

- Argon2id password hashing; hashes never appear in API responses.
- Generic login errors with a dummy verification for unknown emails to reduce
  account-enumeration and timing differences.
- JWT signature, expiry, type, and required-claim validation.
- Database-backed role checks; frontend role checks are never trusted alone.
- Registration `extra="forbid"` blocks client-supplied roles.
- Custom `RequestValidationError` handler removes submitted `input` values, so
  validation errors never echo passwords.
- Secrets come from environment variables. Production fails safely on a
  missing or weak JWT secret.
- CORS allows only exact origins from `CORS_ORIGINS`. Development defaults to
  the two local Vite origins; production requires an explicit list. Wildcards,
  credentials, paths, queries, and fragments are rejected.
- Passwords are not written to logs; request bodies are not logged.
- SQLAlchemy parameterized queries and a per-request session.
- Auth pages prevent duplicate submissions and validate on the client, while
  the backend re-validates every field.
- Uploads validate extension, MIME type, file signature, size, and filename
  safety on the backend; the client checks are convenience only.
- Files are stored outside any public static directory with generated names,
  and every read re-checks authorization before opening the file.
- Protected downloads and previews use Bearer-authenticated fetches; guests
  cannot download approved shared files.
- Path traversal is blocked for both client filenames and stored paths.

Not implemented in this phase: rate limiting, account lockout, refresh tokens,
password reset, email verification, OAuth, server-side token revocation, and
antivirus scanning. Basic file-signature checks are not a substitute for
malware scanning in a production deployment.

## Database

- **Engine:** SQLite via SQLAlchemy 2.x, synchronous connections.
- **Location:** `backend/data/technexa.db`.
- **Creation:** the `data/` folder, database file, and tables are created
  automatically on startup. Existing data is never dropped.
- **Sessions:** a new SQLAlchemy session is provided per request through
  `get_db()` and always closed afterwards.
- **Foreign keys:** SQLite foreign-key enforcement is enabled per connection.

Tables created:

| Table             | Purpose                                                   |
| ----------------- | --------------------------------------------------------- |
| `users`           | Student and admin accounts with Argon2 password hashes.   |
| `branches`        | Engineering branches with unique names/codes and `created_at`. |
| `semesters`       | Semester numbers with a positive-number check.            |
| `subjects`        | Subjects linked to a branch and semester.                 |
| `documents`       | Document metadata, storage path, hash, moderation state, exam year, and processing status. |
| `document_pages`  | One extracted-text row per page, with method, confidence, and review status. |
| `document_chunks` | Reserved for future semantic-search chunks; not populated in Phase 5A. |
| `document_moderation_logs` | Immutable approve/reject/remove history per document. |

### Phase 4A–5A schema upgrades

`app/database/migrations.py` runs after `create_all()` on every startup. It
adds columns only when they are missing:

Phase 4A:

- `branches.created_at` — `DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`.
- `documents.exam_year` — nullable `INTEGER`, with an index.

Phase 4B–4C:

- `documents.original_filename`, `mime_type`, `file_size`, `sha256_hash`,
  `description`, `unit`, `approved_by_id`, `approved_at`, and
  `moderation_reason`.
- Indexes on `documents.exam_year`, `documents.sha256_hash`, and
  `documents.approved_by_id`.
- A new `document_moderation_logs` table with document, admin, previous status,
  new status, reason, and timestamp columns.

Phase 5A:

- `documents.processing_status` — `VARCHAR(20) NOT NULL DEFAULT 'pending'`, with
  an index.
- `documents.processing_error`, `documents.processed_at`, and
  `documents.page_count`.
- A new `document_pages` table with a cascading foreign key to `documents`, a
  unique `(document_id, page_number)` constraint, a document index, and a
  combined document/status index.

The upgrades use additive `ALTER TABLE ... ADD COLUMN` and
`CREATE INDEX IF NOT EXISTS` statements. They never drop or recreate a table and
never delete or rewrite existing rows. `create_all()` creates only missing
tables, so existing Phase 4A–4C data is preserved. The development database was
upgraded in place: all seven original tables and their zero rows were retained,
and `document_pages` plus the four processing columns were added.

## Frontend setup

From the project root:

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173/`.

Routes:

| Path                                              | Page             | Access                                      |
| ------------------------------------------------- | ---------------- | ------------------------------------------- |
| `/`                                               | Homepage         | Public                                      |
| `/branches`                                       | Branch browsing  | Public                                      |
| `/branches/:branchId`                             | Semester choice  | Public                                      |
| `/branches/:branchId/semesters/:semesterId`       | Subject browsing | Public                                      |
| `/subjects`                                       | Subject search   | Public                                      |
| `/subjects/:subjectId`                            | Subject detail   | Public                                      |
| `/repository`                                     | Repository       | Public                                      |
| `/documents/:documentId`                          | Document detail  | Public for approved shared; owner/admin for private |
| `/upload`                                         | Upload resource  | Student JWT                                 |
| `/my-contributions`                               | My contributions | Student JWT                                 |
| `/my-library`                                     | Private library  | Student JWT                                 |
| `/admin/moderation`                               | Moderation       | Admin JWT                                   |
| `/login`                                          | Login            | Public; authenticated users redirect home.  |
| `/register`                                       | Registration     | Public; authenticated users redirect home.  |
| `*`                                               | Redirect         | Unknown paths redirect to `/`.              |

The catalogue journey is **Home → Branch → Semester → Subject → Resources**.
Each page loads real API data and shows dedicated loading, error, and empty
states. The subject page displays “No resources available yet” when a subject
has no approved shared resources. The repository supports branch, semester,
subject, document type, exam year, title search, and pagination filters. Both
the repository and subject pages keep their filters and page in the URL, so
refresh, back/forward, and copied links restore the same view.

Homepage search uses the existing public subject and document endpoints. It
searches subject names, subject codes, and document titles only; it does not
search document contents, OCR text, or arbitrary topics. Results are shown as
separate subject and document groups with links to the full `/subjects?q=…`
and `/repository?q=…` lists.

`useApiQuery` aborts stale requests, and keyed result components reset the
loading state when filters or route parameters change.

The homepage, features, roadmap, and API status remain publicly accessible
without signing in. The navbar shows **Sign in / Create account** when
anonymous and the user's name, role, and **Log out** when authenticated.

Authentication state lives in `AuthProvider` and is exposed through `useAuth`.
`services/http.ts` attaches the Bearer token, normalizes API errors, and clears
the session on `401`. Login and registration include inline validation,
show/hide password controls, loading states, duplicate-submit prevention, and
success/error feedback.

The homepage presents a hero search, branch quick start, resource shortcuts, a
how-it-works section, a contribution call to action, and an about section. The
hero search calls the existing public subject and document endpoints and shows
top matches with links to the full result lists. It searches subject names,
subject codes, and document titles only.

To point the frontend at a different backend URL, copy
`frontend/.env.example` to `frontend/.env.local` (ignored by Git) and set
`VITE_API_BASE_URL`:

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
```

The built-in fallback in `frontend/src/services/http.ts` keeps local development
working when no environment file is present. The deployed Render Static Site
sets the same variable at build time; see
[Render deployment](#render-deployment).

## Render deployment

> **Status: free-demo preparation, not a public-production release.**
> This section describes the free-only demonstration configuration added in
> Phase 13. It has not been deployed from this repository, and the Docker image
> has not been built or run here because Docker and Podman are unavailable in
> the development environment. Verify the image locally before creating the
> Render Blueprint. The production-hardening items in
> [Security notes](#security-notes) are still required before any public,
> account-bearing release.

### Architecture

| Component | Render service | Technology |
| --- | --- | --- |
| API | `technexa-api` (free Docker Web Service) | FastAPI + Uvicorn, one worker |
| Web app | `technexa-web` (free Static Site) | React + TypeScript + Vite |
| Data | none | Ephemeral `/tmp` SQLite + uploads, rebuilt from the image on each start |

- The API is the only component that reads or writes the database and uploads.
- Uploaded files are never served by a public static mount. They are delivered
  through API endpoints and previewed by the frontend from blob URLs.
- One backend instance is intentional. SQLite and the in-process worker assume a
  single writer. Do not scale the API service.
- The frontend's API URL is compiled into the bundle at build time. Changing it
  requires a rebuild/redeploy, not just an environment-variable change.
- The backend is authoritative for feature availability through
  `GET /api/config`. The frontend's `VITE_DEMO_MODE` value is only a cold-start
  presentation hint and never overrides a successful backend response.

### Render services

The root-level [`render.yaml`](render.yaml) defines both free services.

| Setting | `technexa-api` | `technexa-web` |
| --- | --- | --- |
| Type | Web Service | Static Site |
| Plan | Free | Free |
| Runtime | Docker | Static |
| Root directory | repository root (Docker context `backend`) | `frontend` |
| Dockerfile | `backend/Dockerfile` | — |
| Build command | Dockerfile build | `npm ci && npm run build` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1` | — |
| Publish directory | — | `dist` |
| Health check | `/api/health` | not applicable |
| Persistent disk | none (free plan cannot attach one) | — |
| SPA rewrite | — | `/*` → `/index.html` (200 rewrite) |

The service URLs in `render.yaml` assume Render's default
`*.onrender.com` names. If Render assigns a different URL (for example,
because a name is already taken), update `CORS_ORIGINS` and
`VITE_API_BASE_URL` to match and redeploy the frontend.

### Free-plan behaviour and limitations

- The free Web Service spins down after inactivity and cold-starts on the next
  request. Expect a slow first request while the container starts and the demo
  data is reseeded.
- The free instance has 512 MB of RAM. Demo mode forces processing off, so OCR
  and document extraction never run there.
- There is no persistent disk. The SQLite database and uploads live under
  `/tmp`, which is **ephemeral**: they are recreated from the image on every
  start, restart, or redeploy. Nothing a visitor does is preserved.
- Do not treat the demonstration database as durable and do not store real user
  data in it.

### Demo content and initialization safety

All sample content is baked into the backend image under
[`backend/demo_data/`](backend/demo_data):

| File | Purpose |
| --- | --- |
| `catalogue.json` | 3 branches (`CSE`, `ECE`, `ME`) and 6 subjects. |
| `documents.json` | 8 synthetic previous-year papers with metadata. |
| `files/*.pdf` | The synthetic PDFs referenced by `documents.json`. |

On startup with `DEMO_MODE=true`, the backend:

1. Creates the disposable SQLite parent directory and the uploads root.
2. Refuses to run if the database already contains any non-demo document, so a
   real database can never be contaminated.
3. Seeds semesters 1–8, then the sample catalogue and documents idempotently.
4. Stores each sample file through the same validation used by normal uploads,
   and marks each row `is_demo=true`, `status=approved`, `visibility=shared`.

Initialization **fails loudly** if the bundle is missing, not valid JSON, refers
to an unknown subject, escapes the bundle directory, uses an unsupported file
type, or contains a file that fails upload validation. The container image also
fails its build if `catalogue.json`, `documents.json`, or at least one PDF under
`files/` is missing. A demo deployment therefore cannot start without its
content.

The internal owner of the sample rows is
`demo-content-owner@technexa.invalid`, a non-authenticatable placeholder that
exists only to satisfy the non-nullable `documents.owner_id` foreign key. Login
and registration are disabled in demo mode, its password hash is random and
never disclosed, and it has no administrator role. There is **no usable demo
account**.

### Required environment variables

Backend (`technexa-api`):

| Variable | Value | Notes |
| --- | --- | --- |
| `APP_ENV` | `production` | Enables production validation and disables API docs. |
| `DEMO_MODE` | `true` | Enables the read-only demonstration. Defaults to `false` everywhere else. |
| `JWT_SECRET_KEY` | generated by Render | `generateValue: true`; never commit a real secret. |
| `CORS_ORIGINS` | `https://technexa-web.onrender.com` | Exact origin, no trailing slash, no wildcard. |
| `DATABASE_URL` | `sqlite:////tmp/technexa-demo.db` | Four slashes for an absolute SQLite path. Must not be the default development URL. |
| `UPLOADS_DIR` | `/tmp/technexa-demo-uploads` | Disposable upload root. Must not be the default development directory. |
| `PROCESSING_ENABLED` | `false` | Demo mode forces processing off even if this is set to `true`. |
| `OCR_LANGUAGE` | `eng` | Kept for parity; OCR does not run in demo mode. |

Demo mode refuses to start unless `DATABASE_URL` and `UPLOADS_DIR` are set to
explicit non-default values, so it cannot accidentally write into a real local
database or uploads tree.

Optional backend variables keep their existing defaults:
`ACCESS_TOKEN_EXPIRE_MINUTES`, `MAX_UPLOAD_SIZE_MB`, `PROCESSING_MAX_PAGES`,
`PROCESSING_OCR_DPI`, and the other `PROCESSING_*` limits. See
[Environment variables](#environment-variables).

Frontend (`technexa-web`):

| Variable | Value | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://technexa-api.onrender.com` | Build-time value compiled into the bundle. |
| `VITE_DEMO_MODE` | `true` | Presentation hint only; the backend remains authoritative. |
| `NODE_VERSION` | `24.22.1` | The repository requires Node `>=20.19.0`. |

No real secret belongs in `render.yaml`, `frontend/.env.example`, or any
tracked file. `JWT_SECRET_KEY` is generated by Render and stored only in the
service environment.

### Docker implementation

[`backend/Dockerfile`](backend/Dockerfile) uses a pinned Debian-based Python
image. It still installs `tesseract-ocr`, `tesseract-ocr-eng`, `sqlite3`, and
`gosu` so the same image also supports a normal disk-backed deployment; demo
mode simply never invokes OCR. It installs `backend/requirements.txt`, copies
only the backend context, verifies that the demo bundle is present, and starts
Uvicorn with one worker and no development reload.

The build fails if `backend/demo_data/catalogue.json`,
`backend/demo_data/documents.json`, or any PDF under
`backend/demo_data/files/` is missing. The container does not copy the local
`.env`, the development database, uploads, tests, or caches;
[`backend/.dockerignore`](backend/.dockerignore) excludes them, and it does not
exclude `demo_data/`.

The entrypoint ([`backend/docker-entrypoint.sh`](backend/docker-entrypoint.sh))
has two branches:

- **`DEMO_MODE=true`**: does not create, inspect, or chmod `/var/data`. It drops
  privileges with `gosu` (when started as root) and starts the application. The
  disposable `/tmp` paths are created by the application on startup.
- **Otherwise (disk-backed)**: creates `/var/data`, makes the mount root and its
  direct children writable by `technexa`, then drops privileges with `gosu`.

The demo branch deliberately avoids `/var/data`: silently falling back to a
directory that looks persistent would misrepresent where the data lives.

To build and inspect the image locally (Docker is not required for Render, but
is useful for verification):

```bash
docker build -t technexa-api ./backend
docker run --rm technexa-api test -f /app/demo_data/documents.json
docker run --rm technexa-api sh -c 'ls /app/demo_data/files/*.pdf | wc -l'
```

To run the free demo locally:

```bash
docker run --rm -p 8000:8000 \
  -e APP_ENV=production \
  -e DEMO_MODE=true \
  -e JWT_SECRET_KEY="<paste a generated secret>" \
  -e CORS_ORIGINS=http://localhost:5173 \
  -e DATABASE_URL=sqlite:////tmp/technexa-demo.db \
  -e UPLOADS_DIR=/tmp/technexa-demo-uploads \
  technexa-api
```

Generate the secret separately, for example:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Do not paste the generated value into a tracked file.

### Ephemeral data and demo seeding

The demonstration stores:

| Data | Path |
| --- | --- |
| SQLite database | `/tmp/technexa-demo.db` |
| SQLite WAL/SHM files | `/tmp/technexa-demo.db-wal`, `/tmp/technexa-demo.db-shm` |
| Sample uploads | `/tmp/technexa-demo-uploads/shared/` |

Because `/tmp` is ephemeral, a restart can discard the database and uploads.
Startup rebuilds them from `backend/demo_data`. The seed is idempotent, so a warm
restart against the same filesystem does not duplicate rows or files.

The normal disk-backed deployment described in earlier phases is **not** part of
this Blueprint. If a future release needs durable data, re-add a paid disk (or a
managed database), point `DATABASE_URL` and `UPLOADS_DIR` at it, and remove
`DEMO_MODE=true`. Do not claim that the free demonstration persists data.

### URL checklist after deploying

1. Confirm the actual backend and frontend URLs. If they differ from the
   `render.yaml` defaults, update `CORS_ORIGINS` and `VITE_API_BASE_URL`, then
   redeploy both services.
2. Open `https://<api-host>/api/health` and confirm `200`.
3. Open `https://<api-host>/api/config` and confirm `demo_mode: true`,
   `uploads_enabled: false`, `accounts_enabled: false`,
   `processing_enabled: false`, and `guest_downloads_enabled: true`.
4. Open the homepage and confirm the read-only demonstration banner appears.
5. Browse branches, semesters, and subjects; confirm 3 branches and 6 subjects.
6. Search for a subject and for a document title.
7. Open a sample paper, confirm the inline preview loads, and download it while
   signed out. The download must return the synthetic PDF.
8. Confirm `/login`, `/register`, `/upload`, `/my-library`,
   `/my-contributions`, and `/admin/moderation` show the unavailable page rather
   than a working form.
9. Confirm `https://<web-host>/robots.txt` returns `Disallow: /`.
10. Cold-start the free backend and repeat steps 2, 3, and 7 to confirm the demo
    content is recreated after a spin-down.

### Redeployment, restarts, and downtime

- The free plan spins the service down after inactivity. The first request
  after a spin-down waits for the container to start and the demo seed to run.
- Keep exactly one API instance. Do not enable autoscaling or multiple
  instances.
- Schema upgrades are additive and run automatically at startup
  (`Base.metadata.create_all` plus `apply_schema_updates`). Existing rows are
  preserved; no destructive migration is performed.
- A redeploy replaces the image. Because there is no disk, the next start
  recreates the disposable database and uploads from the new image's
  `backend/demo_data`.
- Changing `VITE_API_BASE_URL` requires a frontend rebuild. Changing backend
  environment variables requires a backend restart/redeploy.
- Demo mode forces processing off. Do not expect queued OCR work to resume.

### OCR requirements and limitations

The demonstration does not run OCR or document processing: demo mode forces
`PROCESSING_ENABLED=false`, and the processing routes return `503`. The image
still contains Tesseract so the same Dockerfile can support a normal,
disk-backed deployment; that path is unchanged and documented in earlier
phases.

If a future deployment enables processing, use at least 1 GB RAM, keep
`PROCESSING_WORKERS=1`, and keep the existing page, DPI, pixel, dimension, and
timeout limits. A single 200-DPI page near the pixel limit can use more than
100 MB while rendering. The free 512 MB instance is not suitable for OCR.

### Security notes

Implemented in this phase:

- `/docs`, `/redoc`, and `/openapi.json` are disabled when
  `APP_ENV=production`.
- Baseline security headers are added to API responses
  (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`, and HSTS in production). The static site sets
  corresponding headers in `render.yaml`, including `X-Robots-Tag:
  noindex, nofollow`.
- Production CORS requires explicit exact origins. Wildcards, credentials in
  origins, paths, queries, and fragments are rejected.
- Demo mode rejects accounts, registration, uploads, private libraries,
  contributions, moderation, and processing with an explicit `503`; it never
  reports success for a disabled operation.
- Guest downloads are allowed **only** for approved, shared or public documents
  with `is_demo=true`. Normal mode still returns `401` for anonymous downloads,
  and private or non-demo documents remain inaccessible.
- The internal demo owner is not a usable account: login and registration are
  disabled, its password hash is random, and it has no admin role.
- Demo mode refuses to start unless `DATABASE_URL` and `UPLOADS_DIR` are
  explicit non-default values, and refuses to seed a database that already
  contains non-demo documents.
- Uploaded files remain outside any public static mount and are delivered
  through API endpoints.
- Unexpected server errors return a generic JSON message; tracebacks are
  logged, not returned to the client.
- SQLite uses WAL mode and a five-second busy timeout, while keeping
  `PRAGMA foreign_keys=ON` on every connection.
- `frontend/public/robots.txt` is `User-agent: *` / `Disallow: /`, and the
  static site sends `X-Robots-Tag: noindex, nofollow`.

Robots directives are advisory, not access control. They discourage crawlers
but do not make the demonstration private. The demo is intentionally public and
read-only; remove both directives deliberately if a future public production
release should be indexed.

Not implemented; still required before public production:

- Rate limiting or account lockout on login/registration.
- JWT revocation/refresh tokens; logout is client-side only.
- A strict Content-Security-Policy and HttpOnly token storage.
- Antivirus/malware scanning of uploads.
- Email verification or institutional-domain restriction.
- Automated off-site backups, uptime monitoring, and alerting.
- PostgreSQL or another multi-instance database architecture.
- Durable storage for user data. The free demonstration has none.

Do not describe this configuration as public-production ready.

### Troubleshooting

| Symptom | Check |
| --- | --- |
| Backend fails at startup with `JWT_SECRET_KEY must be set` | `APP_ENV=production` is set but `JWT_SECRET_KEY` is missing or too short. |
| Backend fails with `CORS_ORIGINS must be set` | Set the exact frontend origin, including `https://`, with no trailing slash. |
| Backend fails with `DEMO_MODE requires ... DATABASE_URL` or `UPLOADS_DIR` | Demo mode requires explicit non-default paths; use the `/tmp` values from `render.yaml`. |
| Backend fails with a demo bundle error | `backend/demo_data/` is incomplete. The image build should have failed first; rebuild the image. |
| Backend refuses to seed because of non-demo documents | The database contains real rows. Demo mode must use a disposable database, never a real one. |
| Health check returns 502 or times out | The free instance may be cold-starting. Inspect Render logs and confirm it listens on `$PORT`. |
| First request is very slow | Expected on the free plan after a spin-down; the container restarts and reseeds. |
| `database is locked` | Confirm one API instance; avoid long transactions. WAL and the five-second busy timeout reduce contention. |
| OCR does not run | Expected: demo mode disables processing. |
| Direct links such as `/repository` return 404 | The SPA rewrite `/*` → `/index.html` is missing or the frontend was deployed without `render.yaml`. |
| The deployed frontend calls `127.0.0.1:8000` | `VITE_API_BASE_URL` was not set at build time. Set it and redeploy the static site. |
| Sample papers disappear after a restart | Expected: `/tmp` is ephemeral and the content is reseeded from the image. |
| The demonstration still offers login or upload | Check `GET /api/config`; the backend is authoritative. Confirm `DEMO_MODE=true` and redeploy the frontend. |

### Rollback

- Use the Render dashboard to roll back to a previous successful deploy. This
  restores the previous image/build. Any ephemeral `/tmp` data is discarded and
  rebuilt from whichever image is active.
- Additive schema changes are backward-compatible with older application
  versions. Do not delete a real database to roll back.
- For the free demonstration, "restoring data" means redeploying the image that
  contains the intended `backend/demo_data` bundle. There is no durable
  database to restore.
- Backup and restore scripts apply only to a disk-backed deployment. They are
  not part of the free demonstration and are intentionally not used here.

## Testing

Backend tests use an isolated temporary SQLite database and never touch
`backend/data/technexa.db`.

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

Phase 8 brought the suite to 114 tests. Phase 11B added 22 deployment-preparation
tests, and Phase 13 adds 29 demo-mode tests, for **165 backend tests** in total:
13 auth tests, 5 health regression tests, 18 catalogue/repository tests, 36
document tests, 24 processing tests, 18 CORS/configuration tests, 22 backup,
SQLite pragma, production security, and catalogue-seeding tests, and 29 demo
configuration, seeding-safety, and route-enforcement tests.

The 29 demo tests cover:

- Demo mode forcing processing off, and refusing default database or upload
  paths.
- `GET /api/config` reporting the correct flags in normal and demo mode.
- Accounts, registration, uploads, private libraries, contributions, admin
  routes, processing status, reprocessing, pages, details, and deletion all
  returning `503` in demo mode.
- Anonymous download of an approved demo document succeeding, while non-demo,
  private, and pending documents return `404`.
- Normal mode still returning `401` for anonymous downloads.
- Seeding the expected 3 branches, 6 subjects, and 8 documents, idempotent
  re-seeding, refusing a database with real documents, failing safely on a
  missing bundle, and requiring `DEMO_MODE=true`.

The auth, health, and catalogue suites remain unchanged and act as regression
coverage for earlier phases. They cover registration, login, tokens, and roles;
the health and database probes; public branch, semester, and subject listings;
subject filtering; admin catalogue CRUD; duplicate codes and semester numbers;
authorization denial; deletion protection; and public document visibility.

The 36 document tests cover:

- Upload validation: allowed PDF/JPEG/PNG signatures, rejected extension/MIME
  mismatches, corrupt or truncated files, oversized files, unsafe filenames,
  path traversal attempts, and configurable size limits.
- Duplicate detection: the same SHA-256 bytes cannot be uploaded twice while a
  live copy exists, and rejected/removed documents no longer block re-upload.
- Moderation: shared uploads start pending and stay out of the public
  repository; approve, reject with a reason, and remove with a reason succeed;
  reasons are mandatory and length-checked; moderation history is preserved.
- Permissions: guests can view approved shared files but receive `401` for
  downloads; students can download approved shared files; students cannot read,
  preview, download, or delete another student's private document by ID;
  owners can preview their own pending or rejected uploads but cannot download
  them; removed documents stay unavailable to everyone except administrators;
  private libraries are owner-only; admins can preview and download any status.
- Private lifecycle: private uploads are immediately approved for the owner,
  excluded from public listings and moderation, and owner soft-deletion removes
  the file while retaining the database row.
- Response safety: public payloads never expose `file_path`, `sha256_hash`,
  `file_size`, `owner_id`, or moderation reasons.

The 24 Phase 5A processing tests cover:

- Typed PDF extraction, multi-page page numbering, paragraph/question text, and
  empty-page handling.
- Corrupted PDFs failing safely without leaking storage paths.
- Scanned PDF OCR and PNG, JPG, and JPEG image OCR with recorded confidence.
- Low-confidence and empty OCR results marked `needs_review` without fabricated
  text, plus unsupported image types rejected by the processor.
- Pending → processing → completed/failed lifecycle, authorized reprocessing,
  restart recovery, and duplicate scheduling prevention.
- Permissions: guests receive `401`; other students receive `404`; owners and
  administrators can inspect pages; pending, rejected, and private text never
  becomes public; approved shared documents keep public metadata viewing.
- The handwriting interface raising an explicit unavailable error instead of
  returning invented text.

The 18 Phase 8 configuration tests cover:

- Default localhost CORS origins in development and explicit origins in
  production.
- Comma-separated parsing, whitespace trimming, and duplicate removal.
- Rejection of wildcard, credentialed, path, query, fragment, and malformed
  origins.
- CORS middleware allowing a configured origin and rejecting an unknown one.

Frontend checks:

```powershell
cd frontend
npm.cmd run lint
npm.cmd run test
npm.cmd run build
```

`npm run test` uses Node's built-in test runner for the extracted URL,
pagination, search-link, moderation-tab, and demo-mode helpers. It does not
require an additional test framework. The demo-mode tests cover the build-time
hint, backend-authoritative feature flags, safe fallback while the API is
unavailable, the narrow guest-download rule, and the unavailable message. The
suite currently runs 25 tests. The production build is written to
`frontend/dist/`.

Manual browser verification for Phase 4B–4C used a temporary database and a
backend on port `8001`, so the real development database was never touched. It
covered:

- Guest upload access redirecting to login with a preserved reason and returning
  to `/upload` after sign-in.
- A shared PDF upload staying pending, appearing in My Contributions, and being
  absent from the public repository.
- Admin moderation listing the pending upload, loading a safe blob preview,
  approving it, and recording `pending → approved` history.
- The approved document appearing publicly, guest inline preview working, and a
  guest download redirecting to login with the destination preserved; after
  sign-in the download returned `200` and completed.
- A private PNG upload appearing in the owner's Private Library with working
  image preview and download; a second student received “Document not found or
  you do not have access to it.” for the same ID.
- Admin rejection with a reason showing the reason in the owner's My
  Contributions, and admin removal with a reason taking an approved document out
  of the public repository.
- Private library deletion confirmation removing the document from the library.

Phase 5A manual browser verification used a separate temporary database and
backend on port `8001`, so the real development database was never touched. It
covered:

- Uploading a typed two-page PDF: the owner panel showed `Text ready`, two page
  cards numbered 1 and 2, `Readable` status, and the extracted question text
  with paragraph breaks preserved.
- Uploading a scanned PDF: the panel showed `Text ready`, an `OCR` label,
  `96% confidence`, and the recognized question text.
- Clicking `Reprocess text`: the `POST /api/documents/{id}/reprocess` request
  returned `200`, the document returned to `Text queued`/processing, completed
  again, and the page count stayed at one (no duplicate page rows).
- Admin moderation listing both pending uploads with their processing badges,
  extracted page text, and a reprocess action.
- API authorization checks against the same temporary data: guests received
  `401` for pages, status, and reprocess; the owner received `200`; a second
  student received `404` for another student's pages, status, and reprocess;
  the administrator received `200`.

The Phase 4A manual checks were repeated for the public catalogue and repository
journey, including filters, empty states, error states, authentication, logout,
and 390 px mobile layouts.

## Available frontend scripts

| Command           | Description                                     |
| ----------------- | ----------------------------------------------- |
| `npm run dev`     | Start the Vite dev server with hot reload.      |
| `npm run build`   | Type-check with `tsc` and build for production. |
| `npm run preview` | Serve the production build locally.             |
| `npm run lint`    | Lint the frontend with Oxlint.                  |

## Tailwind CSS

Tailwind CSS v4 is wired up through the official Vite plugin:

- `vite.config.ts` registers `tailwindcss()`.
- `src/index.css` imports Tailwind with `@import 'tailwindcss';`.
- Design tokens (such as the font stack) live in the `@theme` block.

There is no `tailwind.config.js` in v4. To customize the theme, extend the
`@theme` block in `src/index.css`.

## Phase 4B–4C scope

Implemented:

- Secure `POST /api/documents/upload` for PDF, JPG/JPEG, and PNG with title,
  branch, semester, subject, document type, optional exam year/unit/description,
  and `Shared`/`Private` visibility.
- Backend validation of extension, declared MIME type, file signature, size,
  filename safety, and path traversal, plus SHA-256 hashing and per-owner
  duplicate detection.
- Generated storage names under `backend/uploads/shared/` and
  `backend/uploads/private/`; no public static access to uploaded files.
- Shared uploads start `pending` and only approved shared documents appear in
  the public repository or public detail endpoint.
- Admin moderation dashboard with pending and approved lists, safe preview,
  approve, reject with a mandatory reason, remove with a reason, and preserved
  moderation history.
- Guest inline viewing of approved shared PDFs/images; protected downloads that
  always require a signed-in account.
- Owner-only private library with preview, download, and soft deletion.
- Student pages for Upload Resource, My Contributions (including rejection
  reasons), Private Library, and Document Details/Preview, with status badges
  and upload progress.
- Guest protected actions redirect to login, preserve the destination and
  action, and return after sign-in; the backend rechecks authorization on every
  request.
- Additive SQLite upgrades for document metadata and a new
  `document_moderation_logs` table; existing tables and rows are preserved.
- 33 new document tests plus the existing 36 auth, health, and catalogue tests.

Not implemented in Phase 4B–4C (delivered in later phases):

- Handwriting recognition.
- AI or semantic search, question-frequency analysis, exam trend charts.
- Answer Bank or external information retrieval.
- Antivirus/malware scanning (only basic signature and integrity checks exist).
- Rate limiting, refresh tokens, password reset, email verification, or OAuth.
- Deployment configuration.

## Phase 5A scope

Implemented:

- A dedicated local processing service that resolves stored files safely and
  never accepts frontend filesystem paths.
- Page-by-page PyMuPDF extraction for typed PDFs with original page numbers and
  normalized text.
- Automatic OCR fallback for low/empty-text PDF pages, plus direct OCR for
  JPG/JPEG and PNG uploads using local Tesseract.
- Configurable page, DPI, timeout, image pixel, dimension, and worker limits.
- Page-level `document_pages` rows with extraction method, OCR confidence,
  review/failed status, and safe error messages.
- Document-level processing metadata and `pending`/`processing`/`completed`/
  `failed` lifecycle with restart recovery and duplicate-job prevention.
- Owner/admin-authorized status, page-reading, and reprocessing endpoints.
- Owner/admin processing panel with status, page counts, OCR labels,
  low-confidence warnings, page-by-page text, and a reprocess action.
- Additive SQLite upgrades that preserve existing tables and rows.
- 24 processing tests plus the existing 69 regression tests.

Not implemented (reserved for later phases):

- Semantic search or a search index over extracted text.
- Handwriting recognition (interface provided, model not installed).
- Question-frequency analysis, exam trend charts, or Answer Bank.
- External or paid OCR/AI services.
- Antivirus/malware scanning.
- Rate limiting, refresh tokens, password reset, email verification, or OAuth.
- Deployment configuration.

## Phase 8 scope

Implemented:

- Homepage search placeholder and helper text now describe the actual search:
  subject names, subject codes, and document titles.
- Homepage results separate subjects and documents, show API-backed counts,
  and link to full `/subjects?q=…` and `/repository?q=…` result lists.
- Repository filters (branch, semester, subject, document type, exam year,
  title search) and page are synchronized with the URL. Refresh, back/forward,
  and copied links restore the same view; invalid values fall back safely.
- Subject search and page are synchronized with the URL on the semester subject
  page and on the new all-subject search page.
- My Contributions, Private Library, and admin moderation use backend
  pagination with Previous/Next controls, current page, totals, and clamped
  pages after deletions or status changes.
- Admin moderation exposes pending, approved, rejected, and removed queues.
- Owners can preview their own pending, approved, or rejected uploads. Downloads
  remain restricted, removed documents stay unavailable, and other students and
  guests still receive `404`.
- CORS origins are read from the `CORS_ORIGINS` environment variable with
  development localhost defaults, production requirements, and strict origin
  validation.

Not implemented in Phase 8:

- Semantic search, vector databases, embeddings, LangChain, Ollama, AI answer
  generation, or OCR topic search.
- Full-text indexing or search over extracted page text.
- A new global search API or search architecture.
- Authentication redesign, cookie-based JWT storage, or token revocation.
- Malware scanning, Alembic migration adoption, or a public-production
  deployment (Phase 11B adds manual Render deployment preparation; see
  [Render deployment](#render-deployment)).

### Manual verification

Phase 8 was checked in a browser against an isolated temporary SQLite database
and uploads directory. The backend ran on `127.0.0.1:8001` and the Vite
development server on `127.0.0.1:5173`; the real development database and
uploads were not used.

Verified in the browser:

- The homepage placeholder reads “Search subjects, codes or document titles”,
  the helper text describes the real scope, and searches return separate
  subject and document groups with links to `/subjects?q=…` and
  `/repository?q=…`.
- Repository filters update the URL immediately, reset pagination, and survive
  refresh and browser back/forward. Pagination adds `page=…` without dropping
  the active filters. Invalid branch, semester, subject, type, year, and page
  values fall back to safe defaults.
- The all-subject page and the semester subject page keep `q` and `page` in the
  URL and restore them on reload.
- My Contributions, Private Library, and admin moderation show real totals and
  Previous/Next controls, with the expected items on each page.
- Admin moderation exposes pending, approved, rejected, and removed queues with
  their own counts, lists, and pagination.
- An owner can preview an own pending or rejected upload inline. The same owner
  receives `404` for an own removed document, and a guest or another student
  receives `404` for a pending upload. Owner downloads of pending uploads remain
  `404`, while administrators can preview and download any status.
- Live CORS responses include `Access-Control-Allow-Origin` only for a
  configured origin and omit it for an unknown origin.
- The homepage, repository, subjects, My Contributions, Private Library, and
  admin moderation pages showed no horizontal overflow at 320, 375, 390, 768,
  1024, 1280, and 1440 CSS pixels.

## Roadmap

1. **Phase 1 — Frontend foundation** ✅ React + TypeScript + Vite, Tailwind,
   folder structure, and the homepage.
2. **Phase 2 — Backend foundation** ✅ FastAPI, SQLAlchemy, SQLite schema,
   health endpoints, and frontend connection status.
3. **Phase 3 — Accounts and access** ✅ Student registration, JWT sign-in,
   role-based authorization, and authentication UI.
4. **Phase 4A — Academic catalogue and repository foundation** ✅ Branches,
   semesters, subjects, public repository metadata, and admin catalogue APIs.
5. **Phase 4B — Uploads and moderation** ✅ Secure PDF/image uploads, duplicate
   detection, admin review, public viewing, protected downloads, and private
   libraries.
6. **Phase 4C — Document experience** ✅ Upload, My Contributions, Private
   Library, document detail/preview, and the admin moderation dashboard.
7. **Phase 5A — Text extraction, OCR, and page-level indexing** ✅ Local
   PyMuPDF extraction, Tesseract OCR fallback, page-level storage, processing
   lifecycle, owner/admin inspection, and reprocessing.
8. **Phases 5–7 — Human-centered redesign** ✅ Warm academic design foundation,
   homepage, academic navigation, document experience, account, upload,
   library, and moderation flows.
9. **Phase 8 — Search, discovery, and release corrections** ✅ Homepage search
   wording and navigation, URL-synced repository and subject filters,
   pagination for student and admin lists, rejected/removed admin queues,
   owner preview policy, and environment-configurable CORS.
10. **Future — Search and insights** Full-text search over extracted text,
    frequently asked analysis, and grounded answer retrieval. Not implemented.

## License

No license has been chosen yet. Add one before distributing the project
publicly.
