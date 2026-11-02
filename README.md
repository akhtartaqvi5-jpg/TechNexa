# TechNexa

**Smarter Preparation. Stronger Engineering.**

TechNexa is a learning platform for engineering students. It is being built to
bring previous year question papers (PYQs), study notes, smart document search,
handwritten notes recognition, frequently-asked-question analysis, and grounded
answer retrieval into one focused workspace.

> **Project status: Phase 3 — Authentication and user roles.**
> The project has a React frontend, a FastAPI backend, an initialized SQLite
> schema, student registration, JWT sign-in, and role-based authorization.
> Document uploads, OCR, search, AI features, the admin dashboard, and
> deployment are intentionally **not** implemented yet.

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
| Routing    | React Router                            | ✅ Phase 3 |
| Linting    | Oxlint                                  | ✅ Phase 1 |
| Backend    | Python, FastAPI, Uvicorn, Pydantic      | ✅ Phase 2 |
| Database   | SQLAlchemy 2.x, SQLite                  | ✅ Phase 2 |
| Auth       | Argon2id (`argon2-cffi`), PyJWT         | ✅ Phase 3 |
| Validation | Pydantic, `email-validator`             | ✅ Phase 3 |
| Testing    | pytest, httpx2                          | ✅ Phase 2 |
| Versioning | Git / GitHub-ready                      | ✅ Phase 1 |

## Project structure

```text
TechNexa/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py            # get_current_user, require_admin
│   │   │   ├── routes/
│   │   │   │   ├── health.py      # /health and /health/database
│   │   │   │   ├── auth.py        # register, login, me, logout
│   │   │   │   └── admin.py       # minimal admin-only status endpoint
│   │   │   └── router.py          # Aggregates API routers
│   │   ├── core/
│   │   │   ├── config.py          # Settings, CORS, JWT secret, expiry
│   │   │   └── security.py        # Argon2 hashing and JWT helpers
│   │   ├── database/
│   │   │   ├── base.py            # Declarative base + init_db()
│   │   │   └── connection.py      # Engine, session factory, get_db()
│   │   ├── models/
│   │   │   ├── user.py            # User
│   │   │   ├── academic.py        # Branch, Semester, Subject
│   │   │   └── document.py        # Document, DocumentChunk
│   │   ├── schemas/
│   │   │   └── auth.py            # Auth request/response schemas
│   │   └── main.py                # FastAPI app, CORS, validation handler
│   ├── scripts/
│   │   └── create_admin.py        # Interactive admin provisioning
│   ├── tests/
│   │   ├── conftest.py            # Isolated temporary test database
│   │   ├── test_health.py         # Health regression tests
│   │   └── test_auth.py           # Auth, token, and role tests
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
│   │   ├── components/            # Navbar, Footer, FormField, PasswordField…
│   │   ├── context/               # AuthProvider and auth context
│   │   ├── hooks/                 # useAuth, useBackendHealth
│   │   ├── layouts/               # MainLayout, AuthLayout
│   │   ├── pages/                 # HomePage, LoginPage, RegisterPage
│   │   ├── services/              # http, authApi, api, tokenStorage
│   │   ├── types/                 # Shared TypeScript types
│   │   ├── utils/                 # Client-side form validation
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
| `JWT_SECRET_KEY`             | Production yes  | —         | Random signing secret, at least 32 chars.    |
| `ACCESS_TOKEN_EXPIRE_MINUTES`| No              | 60        | Access-token lifetime, 5–1440 minutes.       |
| `DATABASE_URL`               | No              | SQLite    | Overrides the SQLite database location.      |

In development, leaving `JWT_SECRET_KEY` empty uses an ephemeral random secret
and logs a warning; existing sessions end when the server restarts. With
`APP_ENV=production`, startup fails if the secret is missing, shorter than 32
characters, or a known placeholder value.

## API endpoints

| Method | Path                   | Auth        | Purpose                                      |
| ------ | ---------------------- | ----------- | -------------------------------------------- |
| GET    | `/api/health`          | Public      | Confirm that the backend is running.         |
| GET    | `/api/health/database` | Public      | Confirm that the SQLite connection works.    |
| POST   | `/api/auth/register`   | Public      | Create a student account.                    |
| POST   | `/api/auth/login`      | Public      | Authenticate and receive a JWT.              |
| GET    | `/api/auth/me`         | Bearer JWT  | Return the authenticated user's safe profile.|
| POST   | `/api/auth/logout`     | Public      | Acknowledge client-side logout (`204`).      |
| GET    | `/api/admin/status`    | Admin JWT   | Minimal admin-only authorization probe.      |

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
  "version": "0.3.0",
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
  authentication. CORS is restricted to the two local frontend origins.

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
- CORS allows only `http://localhost:5173` and `http://127.0.0.1:5173`.
- Passwords are not written to logs; request bodies are not logged.
- SQLAlchemy parameterized queries and a per-request session.
- Auth pages prevent duplicate submissions and validate on the client, while
  the backend re-validates every field.

Not implemented in this phase: rate limiting, account lockout, refresh tokens,
password reset, email verification, OAuth, and server-side token revocation.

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
| `branches`        | Engineering branches with unique names and codes.         |
| `semesters`       | Semester numbers with a positive-number check.            |
| `subjects`        | Subjects linked to a branch and semester.                 |
| `documents`       | Document metadata linked to an owner and subject.         |
| `document_chunks` | Extracted page text linked to a document.                 |

The Phase 3 work reuses the existing `users` table. No tables were dropped,
recreated, or reset, and no existing records were modified. A single temporary
browser-test account was created during verification and removed afterwards.

## Frontend setup

From the project root:

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173/`.

Routes:

| Path        | Page          | Access                                      |
| ----------- | ------------- | ------------------------------------------- |
| `/`         | Homepage      | Public                                      |
| `/login`    | Login         | Public; authenticated users redirect home.  |
| `/register` | Registration  | Public; authenticated users redirect home.  |
| `*`         | Redirect      | Unknown paths redirect to `/`.              |

The homepage, features, roadmap, and API status remain publicly accessible
without signing in. The navbar shows **Sign in / Create account** when
anonymous and the user's name, role, and **Log out** when authenticated.

Authentication state lives in `AuthProvider` and is exposed through `useAuth`.
`services/http.ts` attaches the Bearer token, normalizes API errors, and clears
the session on `401`. Login and registration include inline validation,
show/hide password controls, loading states, duplicate-submit prevention, and
success/error feedback.

The homepage still includes the **Backend API** status row. It calls
`GET /api/health` and shows **Connected**, or **Unavailable** with a **Retry**
button. The request times out after 5 seconds and errors never break the page.
To point the frontend at a different backend URL, create `frontend/.env`
(ignored by Git):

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

Phase 3 covers 13 auth tests plus 5 health regression tests (18 total):
successful registration, duplicate email, password hashing, successful login,
wrong password, unknown email, invalid JWT, expired JWT, `/me` with and without
authentication, student blocked from admin, admin access, registration cannot
create an admin, validation errors do not echo passwords, logout, and the
existing health endpoints.

Frontend checks:

```powershell
cd frontend
npm.cmd run lint
npm.cmd run build
```

The production build is written to `frontend/dist/`.

Manual browser verification covered registration with a mixed-case email,
success feedback and redirect to login, login, navbar authentication state,
reload persistence, logout, invalid login feedback, duplicate email feedback,
invalid/expired token handling, authenticated redirect away from `/login`, and
390 px mobile layouts for both auth pages.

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

## Phase 3 scope

Implemented:

- Student registration with validation, normalized emails, and duplicate
  rejection.
- Argon2id password hashing and generic login errors.
- JWT access tokens with expiry and signature/claim validation.
- `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`.
- `student` and `admin` roles with reusable authorization dependencies.
- Interactive admin provisioning and a minimal admin-only status endpoint.
- Environment-based JWT configuration with production safety checks.
- Login and registration pages with responsive layouts, show/hide password,
  validation, loading/error states, success feedback, redirects, and logout.
- Auth state restoration, expiry handling, and unauthorized response handling.
- Automated auth tests, isolated test database, lint, and production build.

Not implemented (reserved for later phases):

- Password reset or email verification.
- Google or Apple login / OAuth.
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
3. **Phase 3 — Accounts and access** ✅ Student registration, JWT sign-in,
   role-based authorization, and authentication UI.
4. **Phase 4 — Documents and search** Next: PYQ/notes browsing, uploads, smart
   search, OCR, and admin moderation workflows.

## License

No license has been chosen yet. Add one before distributing the project
publicly.
