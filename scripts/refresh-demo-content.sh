#!/bin/sh
# Refresh the running loopback demo without replacing its in-memory database.
set -eu
cd "$(dirname "$0")/.."
compose() { docker compose -f docker-compose.demo.yml "$@"; }

if [ -z "$(compose ps --status running -q backend)" ]; then
    printf '%s\n' 'Start the demo backend first with docker compose -f docker-compose.demo.yml up --build -d --wait.' >&2
    exit 1
fi

compose cp backend/scripts/demo_public_content.py backend:/app/scripts/demo_public_content.py
compose cp backend/demo_content backend:/app/
compose exec -T backend python -m scripts.demo_public_content
compose up --build -d --no-deps --wait frontend
