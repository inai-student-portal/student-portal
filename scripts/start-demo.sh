#!/bin/sh
# Fail closed when upgrading from the old ephemeral demo; never delete data.
set -eu
cd "$(dirname "$0")/.."
compose() { docker compose -f docker-compose.demo.yml "$@"; }

if ! command -v docker >/dev/null 2>&1; then
  printf '%s\n' 'Docker/OrbStack is not available. Start OrbStack first.' >&2
  exit 2
fi

old="$(compose ps --all --quiet backend 2>/dev/null || true)"
if [ -n "$old" ]; then
  old_mount="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/demo"}}{{.Type}}{{end}}{{end}}' "$old" 2>/dev/null || true)"
  old_tmpfs="$(docker inspect -f '{{if index .HostConfig.Tmpfs "/demo"}}tmpfs{{end}}' "$old" 2>/dev/null || true)"
  if [ "$old_mount" = "tmpfs" ] || [ "$old_tmpfs" = "tmpfs" ]; then
    printf '%s\n' \
      'STOP: A previous demo container still uses volatile /demo tmpfs.' \
      'Upgrading it now may destroy its prepared users and publications.' \
      'Back up that old demo before switching storage. See docs/demo-guide.md.' >&2
    exit 3
  fi
fi

compose up --build -d --wait
sh scripts/smoke-demo.sh
