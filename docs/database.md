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

## SQLite inventory and online snapshot (SP-008 follow-up)

Before any transfer, **on a trusted development computer**, locate local SQLite candidates without modifying them:
```sh
cd ~/Developer/student-portal
find backend -maxdepth 3 -type f \( -name '*.db' -o -name '*.sqlite' -o -name '*.sqlite3' \) -print
```
If one exists, inventory it with the Python 3.11 backend interpreter:
```sh
cd backend
python scripts/sqlite_inventory.py --source /absolute/path/to/student_portal.db
```
This prints **table names, column names and counts, not row contents**. The inventory script opens the original database in read-only mode. For a SQLite-consistent private backup:
```sh
python scripts/sqlite_inventory.py --source /absolute/path/to/student_portal.db \
  --backup-dir /private/path/outside/project/sqlite-snapshots
```
The backup is created with restrictive permissions (directory `0700`, file `0600`), and is verified for integrity and schema/row-count consistency. It may still contain sensitive user information: do **not** attach it to GitHub, put it in a repository, or share it here. It remains the operator's responsibility to protect and retain it appropriately.

## PostgreSQL recovery rehearsal (CI)
The disposable PostgreSQL integration job adds a synthetic setting, creates a custom-format `pg_dump`, restores it with `pg_restore` into a different database (`student_portal_restore`), then compares all table names, row counts and SHA-256 content digests (including `alembic_version`). Logs contain only counts and pass/fail, not row values. The temporary CI dump is deleted at the end and is not uploaded as an artifact.

**This is a recovery rehearsal, not a production backup system.** Production still requires backup scheduling, encryption, off-site storage, retention, monitoring, and a recovery runbook validated on the actual hosting provider.

## Real-data SQLite-to-PostgreSQL migration
**Not executed.** Before automating an actual transfer we need the source-file inventory and stakeholder approval on whether user data is to be retained. Do not run direct transfers against an occupied PostgreSQL database; create a staging copy, preserve backups and reconcile all 11 tables, constraints, indexes, JSON values and primary-key sequences. After successful rehearsal, plan a cutover/rollback window.
