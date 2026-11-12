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
docker compose -p "$project" -f docker-compose.e2e.yml \
  up --build --abort-on-container-exit --exit-code-from runner runner
browser_status=$?
set -e

echo "Backend pytest exit: $backend_status"
echo "Browser E2E exit: $browser_status"
if [ "$backend_status" -ne 0 ] || [ "$browser_status" -ne 0 ]; then
  exit 1
fi
echo "Both suites reported success."
