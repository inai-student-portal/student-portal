#!/bin/sh
# Free, isolated Playwright E2E suite for Student Portal.
# Keeps the user's preview project and local student_portal.db untouched.
set -eu

cd "$(dirname "$0")/.."
E2E_RUN_ID="$(uuidgen | tr '[:upper:]' '[:lower:]')"
export E2E_RUN_ID
project="student-portal-e2e"

cleanup() {
  docker compose -p "$project" -f docker-compose.e2e.yml down --remove-orphans || true
}
trap cleanup EXIT INT TERM

mkdir -p .e2e-results

echo "Running isolated Student Portal QA (run $E2E_RUN_ID)"
echo "Your local preview on http://localhost:3000 remains untouched."
echo "Failed-test evidence: .e2e-results/"
echo "==== BACKEND PYTEST ===="
set +e
docker compose -p "$project" -f docker-compose.e2e.yml --profile backend-tests \
  run --build --rm --no-deps backend-tests
backend_status=$?

echo "==== CHROMIUM E2E: ADMIN / STUDENT / PUBLIC ===="
# Rebuild the application under test, not the user's running preview.
# Build the browser dependencies only when necessary: BuildKit can make an
# unnecessary remote HEAD request for the Playwright base image even when
# a working copy already exists in Docker's local image store.
docker compose -p "$project" -f docker-compose.e2e.yml build backend frontend
app_build_status=$?
browser_status=1
if [ "$app_build_status" -eq 0 ]; then
  runner_image="${project}-runner:latest"
  runner_ready=0

  # Never reuse stale npm dependencies: compare the runner's actual lockfile.
  # Current E2E specs, src and config are mounted read-only at runtime.
  if docker image inspect "$runner_image" >/dev/null 2>&1 &&
     docker run --rm --entrypoint cat "$runner_image" /work/package-lock.json |
       cmp - frontend/package-lock.json >/dev/null 2>&1; then
    echo "Using cached Playwright runner with matching package-lock.json."
    runner_ready=1
  else
    echo "Playwright image not cached or dependencies changed; building."
    for attempt in 1 2 3; do
      echo "Playwright image build attempt $attempt/3"
      if docker compose -p "$project" -f docker-compose.e2e.yml build runner; then
        runner_ready=1
        break
      fi
      if [ "$attempt" -lt 3 ]; then
        echo "Runner image build failed (possible transient registry connection). Retrying."
        sleep 3
      fi
    done
  fi

  if [ "$runner_ready" -eq 1 ]; then
    docker compose -p "$project" -f docker-compose.e2e.yml \
      up --no-build --abort-on-container-exit --exit-code-from runner runner
    browser_status=$?
  else
    echo "INFRASTRUCTURE ERROR: Could not prepare Chromium runner image." >&2
    echo "No browser tests ran. Check mcr.microsoft.com connectivity." >&2
  fi
else
  echo "INFRASTRUCTURE ERROR: Could not build the test application." >&2
  echo "No browser tests ran." >&2
fi
set -e

echo "Backend pytest exit: $backend_status"
echo "Browser E2E exit: $browser_status"
if [ "$backend_status" -ne 0 ] || [ "$browser_status" -ne 0 ]; then
  exit 1
fi
echo "Both suites reported success."
