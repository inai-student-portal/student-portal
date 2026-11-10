#!/usr/bin/env sh
# SP-003: Build in a disposable Compose container.
# Never run `next build` inside a container already running `next dev`;
# both commands use the same .next directory and can corrupt one another.
set -eu
cd "$(dirname "$0")/.."

docker compose run --rm --no-deps \
  -e NODE_ENV=production \
  -e NEXT_TELEMETRY_DISABLED=1 \
  frontend npm run build
