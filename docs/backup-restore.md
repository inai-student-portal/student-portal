# Student Portal — encrypted offsite backup and recovery (SP-008)

**Status:** software integration and isolated CI rehearsal. Not evidence of
working university backups, offsite credentials, or a real disaster recovery.

## Scope and trust boundaries

- A one-shot `backup` Compose profile uses the PostgreSQL **17** client to
  produce a custom-format `pg_dump` with a checked SHA-256 manifest.
- The same restic snapshot contains that dump and **all uploaded media**,
  including private documents. Media files are checked against a SHA-256
  manifest after restoration.
- Restic encrypts the snapshot before uploading it to a **separate offsite
  repository**. The backup profile rejects local repositories, except
  the single hard-coded path `/ci-restic-repo` with a CI-only opt-in flag.
- Raw `pg_dump` and restored files live only inside a bounded disposable
  container `tmpfs`, not a host bind mount or persistent volume.
- The worker has no published network ports and mounts media **read-only**;
  production PostgreSQL is never used as a restore target. An isolated,
  disposable `restore-db` service is used by the `restore-drill` command.
- Restic repository encryption is **not** a substitute for versioning,
  object-lock/immutability, separate credentials, or a disaster recovery
  access policy: an administrator holding the repository credentials can
  still delete remote backups.

### Important consistency limitation

PostgreSQL `pg_dump` takes a transactionally consistent logical DB snapshot.
Media files are copied afterward, **without an application-wide write lock**.
The two are held in one restic snapshot but not atomically captured at a
single instant. For a strict DB↔media recovery point, prevent writes for
the full backup window (maintenance mode or upstream write blockade),
then verify references in a rehearsal. Do not claim point-in-time media
consistency from a green CI result.

## Required operator configuration

Deploy `docs/production-deployment.md` first and back up both
`POSTGRES_*` and media volumes. In an operator-owned
`/opt/student-portal/.env.backup` (file mode `0600`), configure
`RESTIC_REPOSITORY`, a **new and independent** 32+-character
`RESTIC_PASSWORD`, and `BACKUP_HOST_ID` (stable unique environment ID,
e.g. `inai-staging-01`). For S3-compatible storage, also provide
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and region/endpoint where
appropriate.

Example repository: `s3:https://s3.example.invalid/BUCKET/inai-staging`
(replace with a real authorized offsite endpoint). Scope credentials to
the intended bucket/prefix; protect them in a secrets manager. The
repository passphrase is required to restore encrypted data, even if cloud
credentials remain available. Keep a separately secured offline copy of
the passphrase and recovery instructions. **Never commit credentials**.

Copy `.env.backup.example` to `.env.backup`, restrict it to the
operator account, and keep it completely separate from `.env.production`.
FastAPI loads the application's environment file and must not receive
offsite account credentials or the restic passphrase.

Review `BACKUP_TMPFS_BYTES` (in `.env.production`, default 2 GiB), and
`RESTORE_DB_TMPFS_BYTES` (default 1 GiB) against data size and RAM.
Increase with care; failures must alert operators. Production backups
will be unable to read legacy private media owned by a different Unix
UID unless those files are safely migrated to the app's storage owner
(uid 999 in the current production Dockerfile).

## Explicit initialization and one-off backup

On an approved staging server, from the checked-out repository root:

```sh
# Explicit initialization; never silently reinitializes a broken repository.
docker compose --env-file .env.production -f docker-compose.prod.yml \
  --profile backup build backup

docker compose --env-file .env.production -f docker-compose.prod.yml \
  --profile backup run --rm backup init

docker compose --env-file .env.production -f docker-compose.prod.yml \
  --profile backup run --rm backup backup
```

Verify an encrypted offsite snapshot exists from an **independent**
operator account before treating the backup as available. Keep in mind
that `restic check` validates repository structure; it is not a complete
recovery test. `restic check --read-data` is more thorough but can be
expensive on remote object stores.

## Schedule daily backups

A systemd timer example is provided in
`deploy/systemd/student-portal-backup.{service,timer}`. It assumes the
repo checkout is at `/opt/student-portal`, that Docker/Compose are
available, and that an authorized host operator installs the units:

```sh
sudo cp deploy/systemd/student-portal-backup.service /etc/systemd/system/
sudo cp deploy/systemd/student-portal-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now student-portal-backup.timer
systemctl list-timers student-portal-backup.timer
```

It runs daily at approximately 02:30 server-local time; systemd catches
up after downtime and `flock` prevents concurrent scheduled backups.
**The timer is not enabled by adding the files to GitHub**. Confirm the
server timezone, user permissions, backup window and retention policy.

Review retention with INAI, then opt in to
`BACKUP_RETENTION_ENABLED=1`: the example keeps 7 daily, 5 weekly and
12 monthly snapshots using restic pruning. Do not enable deletion
until offsite versioning/immutability and restoration are verified.
Monitor both systemd failures and restic failures using the institute's
alerting integration; alert delivery is **not** implemented by this PR.

## Test restore (never write to live DB)

For an **authorized disposable staging environment with sufficient
storage/RAM**:

```sh
docker compose --env-file .env.production -f docker-compose.prod.yml \
  --profile restore-drill up -d --wait restore-db

docker compose --env-file .env.production -f docker-compose.prod.yml \
  --profile backup --profile restore-drill run --rm backup restore-drill

# The disposable DB has only tmpfs; remove it without touching production.
docker compose --env-file .env.production -f docker-compose.prod.yml \
  --profile restore-drill stop restore-db
```

The worker restores the **latest matching** snapshot under
`BACKUP_HOST_ID` into tmpfs, validates dump and media hashes, restores
PostgreSQL tables and checks Alembic revision. It never accepts a
caller-supplied target host in its `pg_restore` command: the target is
hardcoded as `restore-db`, which has no published ports and
disposable storage. Check actual file-to-database references and key
workflows using staging app accounts as a separate institutional UAT.

For **full disaster recovery** on a new host, recover the secret keys,
provision an empty PostgreSQL instance plus media volume, select a
specific restic snapshot ID after independent integrity review, restore
the encrypted repository to a private scratch path, run
`pg_restore --exit-on-error --no-owner --no-acl` against the
**newly provisioned, empty database**, and repopulate media with correct
ownership and permissions. Only switch traffic after accepting a
verified reconciliation report. The automated `restore-drill`
command deliberately does **not** restore over the live system.

## Evidence and release gates

The CI production smoke uses synthetic PostgreSQL rows and a private
media file, stores an encrypted restic repository in a temporary
CI-only volume, restores into a second isolated PostgreSQL instance,
and checks private media hashes and a database marker. CI removes all
test volumes afterward. This proves the recovery path in a disposable
environment, **not** offsite durability, credentials, production-scale
data volumes, or server-side scheduling.

Before launch, secure institutional approval for backup scope,
storage provider, key custody, RPO/RTO, immutable retention, alert
owners, and regular drills; perform a timed restore of an approved
staging snapshot (including private media) using separate credentials.
No part of this work touches an INAI production host or student records.
