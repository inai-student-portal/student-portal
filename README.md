# INAI Student Portal

Web portal for INAI / KGIPI, with public university pages, authenticated student accounts and a role-based CMS.

**Working application branch:** `develop`. The GitHub default `main` branch has not yet been promoted to a verified release. Check out `develop` when developing or testing the portal.

**Release status:** Feature code and automated CI exist. The site is **not approved or deployed as the university production service**. Live migration, real content approval, staging user acceptance, restore rehearsal and operational ownership are still required.

## Technology

- Frontend: Next.js 16, React 19, TypeScript, Mantine, Tailwind
- API: Python 3.11+, FastAPI, SQLAlchemy, Pydantic
- Database: PostgreSQL 17 for staging/production; SQLite for disposable local development and tests
- Browser sessions: HttpOnly cookie, revocable JWT, server-enforced roles, mandatory rotation of administrator-issued passwords and optional TOTP for staff
- Deployment baseline: Docker Compose, Caddy HTTPS, Alembic migrations, private media storage and backup/monitoring scripts

## Local development

```bash
git clone -b develop https://github.com/inai-student-portal/student-portal.git
cd student-portal
cp backend/.env.example backend/.env
python3 -c 'import secrets; print(secrets.token_urlsafe(48))'
```

Copy the generated random value into `backend/.env` as `SECRET_KEY=...`. Keep the local environment private. It must not be committed.

```bash
docker compose up --build -d
docker compose ps
```

The public frontend is at `http://localhost:3000` and FastAPI at `http://localhost:8000/docs`. The **root** `docker-compose.yml` is for development, with hot reload and source mounts. Do **not** expose its services to the public Internet or mistake them for the hardened deployment stack.

For local code changes without Docker see [frontend/README.md](frontend/README.md) and [backend/README.md](backend/README.md).

## Local demo

For a disposable, loopback-only rehearsal with fictional content and a PDF publication walkthrough, see the [local demo guide](docs/demo-guide.md).

## Automated checks

```bash
cd backend
python3 -m pip install -r requirements-dev.txt
python setup.py
python3 -m pytest -q tests
```

Frontend commands (run in a separate terminal):

```bash
cd frontend
npm ci
npx tsc --noEmit
npm run build
npm run test:e2e
```

Do not run `next build` in the same `.next` directory concurrently with `next dev`. Use `scripts/build-frontend-isolated.sh` for the Compose workflow.

Pull requests to `develop` are gated by backend/pytest, PostgreSQL migration tests, frontend production build, real Chromium E2E and production-like smoke testing. CI passing does not constitute real university acceptance.

## Operations and security

- [Deployment and staging](docs/production-deployment.md)
- [Database migration](docs/database.md)
- [Media handling](docs/media.md)
- [Backup and isolated restore](docs/backup-restore.md)
- [Release and rollback](docs/releases.md)
- [Monitoring and incidents](docs/operations.md)
- [Roles and audit](docs/roles-and-audit.md)
- [Account recovery](docs/account-recovery.md)
- [First-login password rotation](docs/mandatory-password-rotation.md)
- [CMS publication](docs/cms-publication.md)
- [Build and CI details](docs/build-and-ci.md)

No self-service public registration or automated email password reset is promised. Account creation and recovery require verified university operators and approved private credential delivery.
