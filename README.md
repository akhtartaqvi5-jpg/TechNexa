# TechNexa

**Smarter Preparation. Stronger Engineering.**

TechNexa is a learning platform for engineering students. It is being built to
bring previous year question papers (PYQs), study notes, smart document search,
handwritten notes recognition, frequently-asked-question analysis, and grounded
answer retrieval into one focused workspace.

> **Project status: Phase 1 — Frontend foundation.**
> This phase initializes the frontend only. Authentication, database operations,
> document uploads, and AI features are intentionally **not** implemented yet.
> The backend (FastAPI + SQLAlchemy + SQLite) will be added in a later phase.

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

| Layer      | Technology                              | Status                 |
| ---------- | --------------------------------------- | ---------------------- |
| Frontend   | React 19, TypeScript, Vite              | ✅ Phase 1              |
| Styling    | Tailwind CSS v4 (`@tailwindcss/vite`)   | ✅ Phase 1              |
| Linting    | Oxlint                                  | ✅ Phase 1              |
| Backend    | Python, FastAPI, SQLAlchemy, SQLite     | ⏳ Phase 2              |
| Versioning | Git / GitHub-ready                      | ✅ Phase 1              |

## Project structure

```text
TechNexa/
├── frontend/
│   ├── public/
│   │   ├── favicon.svg
│   │   └── robots.txt
│   ├── src/
│   │   ├── assets/            # Images and static assets (placeholder)
│   │   ├── components/        # Reusable UI: Navbar, Footer, FeatureCard, Icons
│   │   ├── pages/             # Route-level pages: HomePage
│   │   ├── layouts/           # Page shells: MainLayout
│   │   ├── services/          # Future API clients (placeholder)
│   │   ├── hooks/             # Future custom React hooks (placeholder)
│   │   ├── types/             # Future shared TypeScript types (placeholder)
│   │   ├── App.css            # Small app-level decorative styles
│   │   ├── App.tsx            # Application entry component
│   │   ├── index.css          # Tailwind entry point and base styles
│   │   └── main.tsx           # React DOM bootstrap
│   ├── index.html
│   ├── package.json
│   ├── tsconfig*.json
│   └── vite.config.ts
├── .gitignore
└── README.md
```

## Prerequisites

- [Node.js](https://nodejs.org/) **20.19+** (developed and verified with Node 24)
- npm 10+ (verified with npm 11)
- Git (optional, for version control)

## Getting started

From the project root in **Windows PowerShell**:

```powershell
cd frontend
npm install
npm run dev
```

The development server runs at:

```text
http://localhost:5173/
```

### PowerShell execution policy note

If PowerShell blocks `npm` with an error such as
`npm.ps1 cannot be loaded because running scripts is disabled on this system`,
use the Windows command shim instead:

```powershell
npm.cmd install
npm.cmd run dev
```

Alternatively, allow locally signed scripts for your user account:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## Available scripts

Run these from the `frontend/` directory:

| Command             | Description                                      |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Start the Vite dev server with hot reload.       |
| `npm run build`     | Type-check with `tsc` and build for production.  |
| `npm run preview`   | Serve the production build locally.              |
| `npm run lint`      | Lint the frontend with Oxlint.                   |

The production build is written to `frontend/dist/`.

## Tailwind CSS

Tailwind CSS v4 is already wired up through the official Vite plugin:

- `vite.config.ts` registers `tailwindcss()`.
- `src/index.css` imports Tailwind with `@import 'tailwindcss';`.
- Design tokens (such as the font stack) live in the `@theme` block.

There is no `tailwind.config.js` in v4. To customize the theme, extend the
`@theme` block in `src/index.css`.

## Development conventions

- Keep components small and colocated by responsibility (`components/`,
  `pages/`, `layouts/`).
- Put API calls in `services/`, reusable stateful logic in `hooks/`, and shared
  contracts in `types/`.
- Prefer Tailwind utilities for layout and styling; reserve `App.css` for small
  app-level decorations.
- Do not commit secrets. Environment files are ignored by `.gitignore`; use a
  local `.env` file when configuration is needed.

## Roadmap

1. **Phase 1 — Frontend foundation** ✅ React + TypeScript + Vite, Tailwind,
   folder structure, and this homepage.
2. **Phase 2 — Backend API** ⏳ FastAPI, SQLAlchemy, SQLite, document metadata.
3. **Phase 3 — Documents and search** Planned PYQ/notes browsing, smart search,
   handwritten note recognition.
4. **Phase 4 — Accounts and moderation** Planned student libraries and admin
   approval workflows.

## License

No license has been chosen yet. Add one before distributing the project
publicly.
