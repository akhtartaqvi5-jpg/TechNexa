# TechNexa — Free Render Deployment Runbook

This is the short, copy-paste runbook for publishing the read-only TechNexa
demonstration with GitHub + Render. The full architecture and limitation notes
live in [`README.md`](README.md#render-deployment).

Everything the deployment needs is already committed:

| File | Purpose |
| --- | --- |
| `render.yaml` | Render Blueprint: one free Docker web service + one free static site |
| `backend/Dockerfile` | Backend image, including the image-baked demo data |
| `backend/demo_data/` | 3 branches, 6 subjects, 8 synthetic PDFs |
| `frontend/package-lock.json` | Required by `npm ci` |

No paid service, persistent disk, database, or secret is required.

---

## 1. Create the GitHub repository

1. Sign in to <https://github.com>.
2. Create a **new empty repository** (for example `technexa`).
   - Do **not** add a README, `.gitignore`, or license — the repo already has them.
   - Public or private both work. Private requires granting Render access later.
3. Copy the repository URL, e.g. `https://github.com/<you>/technexa.git`.

## 2. Push the code

From `C:\Users\akhta\Downloads\TechNexa`:

```powershell
# Add the remote (there is none yet)
git remote add origin https://github.com/<you>/technexa.git

# Option A (recommended): deploy the finished feature branch directly.
git push -u origin feature/free-render-demo
git push -u origin main
```

Or, if you prefer `main` to be the deployed branch:

```powershell
# Option B: fast-forward main to the feature branch, then push.
git checkout main
git merge --ff-only feature/free-render-demo
git push -u origin main
git checkout feature/free-render-demo
```

When Git prompts for a password, use a **Personal Access Token** (GitHub →
Settings → Developer settings → Personal access tokens → Fine-grained tokens,
scope: Contents read/write). Or use the GitHub CLI:

```powershell
gh auth login
gh repo create technexa --private --source . --remote origin --push
```

## 3. Create the Render Blueprint

1. Sign in to <https://render.com> with GitHub.
2. **New +** → **Blueprint**.
3. Connect GitHub and select the repository. Grant access if the repo is private.
4. Choose the branch:
   - Option A above → `feature/free-render-demo`
   - Option B above → `main`
5. Render detects `render.yaml` and shows two services:
   - `technexa-api` — free Docker web service
   - `technexa-web` — free static site
6. Click **Apply**. `JWT_SECRET_KEY` is generated automatically; no secret is
   entered by hand.

Wait for both builds to finish. The first backend build installs Tesseract and
Python packages, so it can take several minutes.

## 4. Check the real URLs, then fix CORS if needed

`render.yaml` assumes these default names:

- API: `https://technexa-api.onrender.com`
- Web: `https://technexa-web.onrender.com`

If either name was already taken, Render appends a suffix such as
`technexa-api-1a2b`. In that case the frontend origin and API URL no longer
match, and the site will show network/CORS errors.

Fix it by updating **both** values in `render.yaml`, then commit and push:

```yaml
- key: CORS_ORIGINS
  value: https://<actual-web-host>
...
- key: VITE_API_BASE_URL
  value: https://<actual-api-host>
```

```powershell
git add render.yaml
git commit -m "chore(deploy): point demo at assigned Render URLs"
git push
```

Render redeploys automatically. `VITE_API_BASE_URL` is compiled into the bundle,
so the static site must be **rebuilt**, not just restarted.

## 5. Verify the deployment

Replace the hosts with the real ones.

```powershell
# Backend health
curl.exe -s https://<api-host>/api/health

# Public runtime configuration (must show demo_mode true)
curl.exe -s https://<api-host>/api/config

# Catalogue
curl.exe -s https://<api-host>/api/branches
curl.exe -s https://<api-host>/api/subjects

# A sample PDF must return a real PDF
curl.exe -s -o sample.pdf https://<api-host>/api/documents/1/download
```

Then open the web URL and confirm:

- [ ] Home page loads and shows the demo banner.
- [ ] Branch → semester → subject navigation works.
- [ ] Search returns the 8 sample papers.
- [ ] Inline preview works without signing in.
- [ ] Download works without signing in.
- [ ] `/login`, `/register`, `/upload`, `/admin` show the demo-unavailable page.
- [ ] Browser console has no CORS or 5xx errors.

## 6. Expected behaviour and limits

- The free web service sleeps after inactivity. The first request afterwards can
  take ~1 minute while the container starts and reseeds.
- The database and uploads live under `/tmp` and are **ephemeral**. Every
  restart or redeploy rebuilds the same sample content. Visitor changes are not
  saved, and there are no visitor write operations anyway.
- Do **not** scale the API service above one instance. SQLite and the in-process
  worker assume a single writer.
- Do **not** attach a disk. The free plan has none, and demo mode is designed to
  run without persistence.
- The site sends `X-Robots-Tag: noindex, nofollow` and `robots.txt` disallows all
  crawlers. This is a demonstration, not a public production release.

## 7. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Frontend loads but API calls fail with CORS | `CORS_ORIGINS` does not match the real web host | Update `render.yaml`, push, redeploy |
| Frontend calls the wrong API host | `VITE_API_BASE_URL` is stale | Update it and trigger a static-site rebuild |
| Backend build fails on `demo_data` check | Bundle missing from the image | Confirm `backend/demo_data/` is committed |
| Backend exits at startup with a demo-storage error | `DATABASE_URL`/`UPLOADS_DIR` not under `/tmp` | Use the values in `render.yaml` |
| First request is very slow | Free instance cold start | Wait ~1 minute and retry |
| `502` right after deploy | Container still starting or crashed | Open the Render logs and check the health check |

## 8. What was verified locally

- Backend test suite: 174 passed.
- Frontend production build: `npm ci` lockfile in sync; `tsc -b && vite build`
  succeeds (98 modules).
- Base images and versions exist: `python:3.14.7-slim-bookworm`, Node `24.22.1`.
- PyMuPDF `1.24.14` provides a `cp39-abi3` manylinux wheel for Python 3.14.

Not verified: an actual Docker image build and a live Render deployment. Check
the Render build logs on the first deploy.
