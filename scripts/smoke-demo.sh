#!/bin/sh
# Non-destructive smoke test for the local presentation environment only.
set -eu
root="http://127.0.0.1:3001"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT HUP INT TERM
chmod 700 "$tmp"
check() {
  curl --fail --silent --show-error --max-time 10 -o /dev/null "$root$1"
  printf 'OK %s\n' "$1"
}
check /ready
check /
check /login
check /admin/login
check /students/documents
check /api/clubs
check /api/admin/documents/public
login() {
  email="$1"
  pass="$2"
  curl --fail --silent --show-error --max-time 10 \
    -H 'Content-Type: application/json' \
    -H 'Origin: http://127.0.0.1:3001' \
    -c "$tmp/cookies" \
    -o /dev/null \
    -d "{\"email\":\"$email\",\"password\":\"$pass\",\"audience\":\"$3\"}" \
    "$root/api/auth/login"
  curl --fail --silent --show-error --max-time 10 \
    -b "$tmp/cookies" -o /dev/null "$root/api/auth/me"
  rm -f "$tmp/cookies"
  printf 'OK demo %s login\n' "$3"
}
login 'admin.demo@example.org' 'campus-lab-demo-2026' staff
login 'student.demo@example.org' 'campus-student-demo-2026' student
printf '%s\n' 'Presentation smoke checks passed. Manual visual + PDF publication checks remain.'
