# SP-008 — Database migrations (draft)

**Scope:** opt-in PostgreSQL 17 and Alembic baseline. This does **not** claim existing SQLite data has been migrated. Do not remove, overwrite or discard any existing SQLite file.

## Legacy SQLite
The default `docker-compose.yml` still runs the legacy SQLite local environment. An existing SQLite database may contain student/personal data. **Do not** run `docker compose down -v`, delete `*.db`, or switch it in place without an inventory/backup and approved transfer plan.

To locate candidate files on your Mac without changing them:
```sh
cd ~/Developer/student-portal
find backend -maxdepth 3 -type f \( -name '*.db' -o -name '*.sqlite*' \) -print
```
Before any migration record file path, size, table names and row counts. Confirm whether the university requires their transfer.

## Start new, empty PostgreSQL for development (optional)
1. Copy `postgres.env.example` to `.env.postgres`. Use a URL-safe random password, for example `python3 -c 'import secrets; print(secrets.token_urlsafe(32))'`, and set `POSTGRES_PASSWORD`. Keep file untracked.
2. Keep the separately generated `SECRET_KEY` in `backend/.env`.
3. On this branch, run:
```sh
docker compose --env-file .env.postgres -f docker-compose.yml -f docker-compose.postgres.yml up --build -d
```
The PostgreSQL service is reachable only inside Compose. Backend waits for its healthcheck and applies `alembic upgrade head` before starting FastAPI. Old SQLite files are not modified.
4. Verify:
```sh
docker compose --env-file .env.postgres -f docker-compose.yml -f docker-compose.postgres.yml exec -T backend alembic current
docker compose --env-file .env.postgres -f docker-compose.yml -f docker-compose.postgres.yml exec -T backend alembic upgrade head
```
5. Stop without removing data:
```sh
docker compose --env-file .env.postgres -f docker-compose.yml -f docker-compose.postgres.yml down
```
Never use `down -v` when retaining DB data matters.

## What baseline 0001 does
The first migration explicitly creates 11 existing ORM tables and their indexes on an **empty database**. It does not attempt to merge schemas or migrate populated SQLite databases. Production and PostgreSQL startup no longer rely on `Base.metadata.create_all()`.

## CI
The PostgreSQL integration job starts a disposable PostgreSQL 17 service, applies the migration twice, and tests schema inventory plus insert/read/update/delete. It does not access developer/production data.

## Backups — before any actual transfer
Plan encrypted `pg_dump --format=custom` output kept outside the container and tested via `pg_restore` into a **separate** disposable database. Include ownership, retention, access control and off-site copies in the final runbook. This PR does not yet provide a verified restore, so SP-008 is incomplete.

## Remaining acceptance blockers
- [ ] Explicit inventory and decision on preservation of existing SQLite data
- [ ] CI and local PostgreSQL migration tests green, including schema diff/autogenerate review
- [ ] Real copy rehearsal and reconciliation if SQLite contains data
- [ ] Backup and verified restore into an isolated database
- [ ] Production config/credential rotation and upload volume persistence
