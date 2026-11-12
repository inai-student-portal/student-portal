# Build and CI verification (SP-003 / SP-004 / SP-011)

**Scope:** Instructions verified against the `develop` source tree and active GitHub Actions configuration. Passing automated jobs is **not** a deployment or university UAT sign-off.

## Development Compose

```bash
cp backend/.env.example backend/.env
# Set a unique, uncommitted SECRET_KEY in backend/.env.
docker compose up --build -d
```

The root Compose file is development-only: hot reload, bind mounts and public localhost ports. It must never be used as a public production deployment. Production uses the separate `docker-compose.prod.yml` stack described in [production-deployment.md](production-deployment.md).

Do not run `next build` inside a development container simultaneously running `next dev`, because both write to `.next`. The isolated Compose check is:

```bash
sh scripts/build-frontend-isolated.sh
```

## Actual CI gates

- **Backend smoke and regression tests:** Python 3.11, install `backend/requirements-dev.txt`, compile, `python -m pytest -q tests` (includes module-level pytest functions).
- **PostgreSQL migrations and CRUD:** PostgreSQL 17, Alembic upgrade twice (idempotency), current, schema drift check, migration/integration and disposable backup/restore tests.
- **Frontend production build:** Node.js 22, `npm ci`, reject cookie access in browser components, `npm audit --omit=dev --audit-level=high`, `tsc --noEmit`, `npm run build`.
- **Real student/admin journeys in Chromium:** Playwright with disposable SQLite and seeded **test-only** identities; screenshots and traces are uploaded when tests fail.
- **production-smoke:** build and exercise the isolated production Compose topology with synthetic data and local HTTPS.

The checks run on PRs targeting `develop` or `main`; most also run on pushes to `develop`. Always inspect the actual GitHub Actions results for the exact PR head SHA, and merge only with all relevant gates passing.

## Release restrictions

- The default `main` branch is **not automatically a release** merely because `develop` passes CI. Promotion requires explicit review and staging acceptance.
- A CI smoke environment does **not** prove live DNS/TLS, secure secret storage, external monitoring, staff onboarding, complete approved content, offsite restore or real user acceptance.
- No production build should inherit development demo users, random test secrets, SQLite or permissive debug settings.
- Before launch follow [production deployment](production-deployment.md), [backup/restore](backup-restore.md), [operations](operations.md) and [release/rollback](releases.md).
