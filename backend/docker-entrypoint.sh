#!/bin/sh
# TechNexa container entrypoint.
#
# Two modes are supported:
#
# 1. Disk-backed deployment (default): Render mounts a persistent disk at
#    runtime. The mount root may be owned by root, so the container starts as
#    root, makes /var/data usable by the unprivileged application user, and
#    then drops privileges before running the application.
#
# 2. Free read-only demo (DEMO_MODE=true): no persistent disk is provisioned
#    or expected. Runtime data lives on the ephemeral filesystem and is
#    recreated from the image on every start. This mode never creates or
#    inspects /var/data, because a silent fallback there would look like
#    persistence when none exists.
set -eu

APP_USER="${APP_USER:-technexa}"
DATA_DIR="${DATA_DIR:-/var/data}"
DEMO_MODE="${DEMO_MODE:-false}"

if [ "$DEMO_MODE" = "true" ]; then
    if [ "$(id -u)" = "0" ]; then
        exec gosu "$APP_USER" "$@"
    fi
    exec "$@"
fi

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
