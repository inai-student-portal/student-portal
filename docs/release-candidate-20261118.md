# Student Portal integration candidate (18 November 2026)

This branch merges PR #84 (`35c5de2a33ac2308f5ae889915385bdffe1d4532`) and PR #85 (`d7a9c913bdfc34fc90f39f85107667a3c4e5071c`) for testing. It is **not** a production deployment, a release, or an approved INAI acceptance.

## Merge resolution

The only overlapping files relative to shared ancestor `ef340c8afa55cfa5473d3deb42a4a3e1c524dd4c` were:

- `frontend/src/components/admin/layout/AdminLayout.tsx`: kept PR #84's verified route-gated persistent sidebar (includes staff API retry handling). The PR #85 version would re-mount the sidebar on every route transition and regress the already-passed browser scenario.
- `frontend/src/lib/messages/en.json`, `de.json`, `ky.json`: combined PR #84's private résumé / session messages with PR #85's explicit Bishkek-time / today-and-upcoming labels.

All other changed files from #85 are carried forward. No demo database, user data, or production environment is changed by this merge.

## Acceptance required before integrating into develop

1. Run `sh scripts/run-local-e2e.sh` on this exact branch (Pytest, production Next.js build, Chromium E2E). PR #84 passed 116 backend tests, 3 skipped, 128 browser tests; these results **do not** validate this combined commit.
2. Check PostgreSQL migrations and schema drift (Alembic upgrade/check), SQLite legacy upgrade, actual auth and club concurrency (two simultaneous requests).
3. Conduct QA M01–M24 and critical cross-role browser scenarios, plus demo content, PDF publish/download/archive and privileged-account protection.
4. Run TypeScript `tsc --noEmit` and Next.js production build, confirm no secret/data leakage or regressions.
5. Review and sign off release content, personal-data rules, rollback, backups, staging TLS/MFA/monitoring with INAI.

Do not merge into develop or deploy until checks above pass. GitHub Actions hosted runners may be unavailable due to organization compute limits; record the outputs of local test runs with this exact SHA.
