# TechNexa

**Smarter Preparation. Stronger Engineering.**

TechNexa is a learning platform for engineering students. It is being built to
bring previous year question papers (PYQs), study notes, smart document search,
handwritten notes recognition, frequently-asked-question analysis, and grounded
answer retrieval into one focused workspace.

> **Project status: Phase 2 — Backend foundation and database setup.**
> The project now has a React frontend, a FastAPI backend, and an initialized
> SQLite database schema. Authentication, document uploads, OCR, search, and AI
> features are intentionally **not** implemented yet.

---

## Overview

Engineering students usually gather study material across chats, drives, and
photocopied notes. TechNexa aims to replace that scattered workflow with an
organized library and search that understands documents.

Planned capabilities:

- Previous Year Question Papers, organized by branch, semester, and subject.
- A study notes repository for notes, reference material, and revision sheets.
- Smart search across every uploaded document.
- Handwritten and scanned notes recognition (English only).
- Frequently asked question analysis for exam-focused revision.
- Answer retrieval grounded in notes and trusted educational sources.
- Student accounts with personal libraries.
- Admin moderation and document approval.

## Tech stack

| Layer      | Technology                              | Status    |
| ---------- | --------------------------------------- | --------- |
| Frontend   | React 19, TypeScript, Vite              | ✅ Phase 1 |
| Styling    | Tailwind CSS v4 (`@tailwindcss/vite`)   | ✅ Phase 1 |
| Linting    | Oxlint                                  | ✅ Phase 1 |
| Backend    | Python, FastAPI, Uvicorn, Pydantic      | ✅ Phase 2 |
| Database   | SQLAlchemy 2.x, SQLite                  | ✅ Phase 2 |
| Testing    | pytest, httpx2                          | ✅ Phase 2 |
| Versioning | Git / GitHub-ready                      | ✅ Phase 1 |

## Project structure

```text
TechNexa/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── routes/
│   │   │   │   └── health.py      # /health and /health/database
│   │   │   └── router.py          # Aggregates API routers
│   │   ├── core/
│   │   │   └── config.py          # Settings, CORS origins, database URL
│   │   ├── database/
│   │   │   ├── base.py            # Declarative base + init_db()
│   │   │   └── connection.py      # Engine, session factory, get_db()
│   │   ├── models/
│   │   │   ├── user.py            # User
│   │   │   ├── academic.py        # Branch, Semester, Subject
│   │   │   └── document.py        # Document, DocumentChunk
│   │   └── main.py                # FastAPI app and CORS
│   ├── tests/
│   │   ├── conftest.py            # Isolated temporary test database
│   │   └── test_health.py
│   ├── data/                      # Created automatically; holds technexa.db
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
│   │   ├── components/            # Navbar, Footer, FeatureCard, Icons, BackendStatus
│   │   ├── pages/                 # HomePage
│   │   ├── layouts/               # MainLayout
│   │   ├── services/              # api.ts — backend API client
│   │   ├── hooks/                 # useBackendHealth.ts
│   │   ├── types/                 # Future shared TypeScript types
│   │   ├── App.css
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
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
- Git (optional, for version control)

## Backend setup

All commands below are for **Windows PowerShell** and start from the project
root.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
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

## API endpoints

| Method | Path                  | Purpose                                      |
| ------ | --------------------- | -------------------------------------------- |
| GET    | `/api/health`         | Confirm that the backend is running.         |
| GET    | `/api/health/database`| Confirm that the SQLite connection works.    |

Example `GET /api/health`:

```json
{
  "status": "ok",
  "service": "TechNexa API",
  "version": "0.2.0",
  "message": "TechNexa backend is running."
}
```

Example `GET /api/health/database`:

```json
{
  "status": "ok",
  "database": "connected"
}
```

If the database check fails, the endpoint returns HTTP `503` with:

```json
{
  "status": "error",
  "database": "unavailable"
}
```

CORS is restricted to the local frontend origins
`http://localhost:5173` and `http://127.0.0.1:5173`.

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
| `users`           | Student and admin accounts (schema only).                 |
| `branches`        | Engineering branches with unique names and codes.         |
| `semesters`       | Semester numbers with a positive-number check.            |
| `subjects`        | Subjects linked to a branch and semester.                 |
| `documents`       | Document metadata linked to an owner and subject.         |
| `document_chunks` | Extracted page text linked to a document.                 |

No student, document, or academic records are seeded. The tables are empty by
design in Phase 2.

## Frontend setup

From the project root:

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173/`.

The homepage includes a small **Backend API** status row inside the workspace
card. It calls `GET /api/health` and shows:

- **Connected** when the backend responds.
- **Unavailable** with a **Retry** button when the backend cannot be reached.

The request times out after 5 seconds and errors never break the page. To point
the frontend at a different backend URL, create `frontend/.env` (ignored by Git):

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
```

## Testing

Backend tests use an isolated temporary SQLite database and never touch
`backend/data/technexa.db`.

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

Frontend checks:

```powershell
cd frontend
npm.cmd run lint
npm.cmd run build
```

The production build is written to `frontend/dist/`.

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

## Phase 2 scope

Implemented:

- FastAPI application with health endpoints and CORS.
- SQLAlchemy engine, sessions, and automatic SQLite table creation.
- Initial models: `User`, `Branch`, `Semester`, `Subject`, `Document`,
  `DocumentChunk`.
- Frontend API service and live backend connection indicator.
- Automated backend tests and isolated test database.

Not implemented (reserved for later phases):

- Login, registration, JWT, or password reset.
- Document upload or download.
- OCR or handwriting recognition.
- AI or semantic search, question-frequency analysis.
- Admin dashboard or external answer retrieval.
- Deployment.

## Roadmap

1. **Phase 1 — Frontend foundation** ✅ React + TypeScript + Vite, Tailwind,
   folder structure, and the homepage.
2. **Phase 2 — Backend foundation** ✅ FastAPI, SQLAlchemy, SQLite schema,
   health endpoints, and frontend connection status.
3. **Phase 3 — Documents and search** Next: PYQ/notes browsing, uploads,
   smart search, and handwritten note recognition.
4. **Phase 4 — Accounts and moderation** Planned student libraries and admin
   approval workflows.

## License

No license has been chosen yet. Add one before distributing the project
publicly.
