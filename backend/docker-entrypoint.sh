#!/bin/sh
# TechNexa container entrypoint.
#
# Render mounts the persistent disk at runtime. The mount root may be owned by
# root, so the container starts as root, makes /var/data usable by the
# unprivileged application user, and then drops privileges before running the
# application. This keeps the Uvicorn process non-root while still supporting
# a Render disk whose ownership is not guaranteed by the platform.
set -eu

APP_USER="${APP_USER:-technexa}"
DATA_DIR="${DATA_DIR:-/var/data}"

mkdir -p "$DATA_DIR"

if [ "$(id -u)" = "0" ]; then
    # The mount root and its direct children (database, WAL/SHM files, uploads
    # directory) must be writable by the application user. Subdirectories
    # created by the application inherit the correct ownership.
    chown "$APP_USER:$APP_USER" "$DATA_DIR"
    find "$DATA_DIR" -mindepth 1 -maxdepth 1 \
        -exec chown "$APP_USER:$APP_USER" {} +

    exec gosu "$APP_USER" "$@"
fi

# Already running as a non-root user (for example, a local docker run --user).
exec "$@"
