# syntax=docker/dockerfile:1
#
# TechNexa backend image.
#
# Debian slim is used instead of Alpine because PyMuPDF, Pillow, and
# argon2-cffi publish manylinux wheels that are verified against glibc.
# Python 3.14.7 is pinned to the version used to verify the dependency set.
#
# Tesseract is installed here because Render's native Python runtime does not
# include the Tesseract binary. The sqlite3 CLI is included for operational
# backups (scripts/backup_database.py uses the Python sqlite3 module, but the
# CLI is useful for manual checks).

FROM python:3.14.7-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# tesseract-ocr-eng provides the English language data used by OCR_LANGUAGE=eng.
# gosu lets the entrypoint prepare the Render disk as root and then drop to the
# unprivileged application user.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        tesseract-ocr \
        tesseract-ocr-eng \
        sqlite3 \
        gosu \
        libpq5 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies first so application edits do not invalidate this layer.
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir -r requirements.txt

# The build context is backend/ and .dockerignore excludes .env, data/,
# uploads/, virtual environments, caches, tests, and local database files.
COPY . .

# The free read-only demo rebuilds its ephemeral data from this image-baked
# bundle on every start. Fail the build if the bundle is missing or incomplete
# so a demo deployment can never start without its sample content.
RUN test -f /app/demo_data/catalogue.json \
    && test -f /app/demo_data/documents.json \
    && test -d /app/demo_data/files \
    && test -n "$(find /app/demo_data/files -type f -name '*.pdf' -print -quit)"

RUN groupadd --system technexa \
    && useradd --system --gid technexa --home-dir /app --no-create-home technexa \
    && mkdir -p /var/data \
    && chown technexa:technexa /var/data

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 0755 /usr/local/bin/docker-entrypoint.sh

EXPOSE 8000

# The entrypoint runs as root, ensures /var/data exists and is writable by the
# application user, then drops privileges with gosu before starting Uvicorn.
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
