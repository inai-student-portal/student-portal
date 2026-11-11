#!/bin/sh
# Backup both PostgreSQL and the persistent upload volume in a single
# encrypted restic snapshot. No plaintext DB dump is written to host volumes.
set -eu
umask 077

fail() {
    printf 'Backup error: %s\n' "$1" >&2
    exit 1
}

: "${PGUSER:?PGUSER must be set}"
: "${PGPASSWORD:?PGPASSWORD must be set}"
: "${PGDATABASE:?PGDATABASE must be set}"
: "${RESTIC_REPOSITORY:?RESTIC_REPOSITORY must point to an offsite repository}"
: "${BACKUP_HOST_ID:?BACKUP_HOST_ID must be a stable unique ID for this deployment}"

# Local repositories are permitted ONLY by the isolated GitHub CI override.
case "$RESTIC_REPOSITORY" in
    s3:*|sftp:*|rest:*|b2:*|azure:*|gs:*|rclone:*) ;;
    /ci-restic-repo)
        [ "${BACKUP_ALLOW_LOCAL_REPO_FOR_CI:-0}" = "1" ] ||
            fail "local repositories are disabled outside disposable CI"
        ;;
    *) fail "production requires an offsite restic repository (s3:, sftp:, rest:, b2:, azure:, gs:, rclone:)" ;;
esac

if [ -z "${RESTIC_PASSWORD_FILE:-}" ]; then
    backup_password="${RESTIC_PASSWORD:-}"
    [ "${#backup_password}" -ge 32 ] ||
        fail "RESTIC_PASSWORD must be a distinct random value of at least 32 characters"
else
    [ -r "$RESTIC_PASSWORD_FILE" ] || fail "RESTIC_PASSWORD_FILE is not readable"
fi

export PGHOST=db PGPORT=5432
mkdir -p /work/export /work/restore /work/cache

case "${1:-backup}" in
    init)
        # Explicit operator-only operation: no silent creation of a new repo.
        restic init
        printf 'Encrypted backup repository initialized.\n'
        ;;
    backup)
        [ -d /source-media ] || fail "persistent media mount is missing"
        [ -z "$(find /source-media -type l -print -quit)" ] ||
            fail "media contains symlinks; refusing an incomplete/untrusted snapshot"
        restic cat config >/dev/null || fail "repository inaccessible; run explicit init first"

        # All plaintext files are confined to a disposable in-memory tmpfs.
        pg_dump --format=custom --no-owner --no-acl \
            --file=/work/export/database.dump
        pg_restore --list /work/export/database.dump >/dev/null
        (
            cd /work/export
            sha256sum database.dump > database.sha256
            printf 'source=student-portal\nformat=pg_dump_custom\n' > metadata.txt
            date -u '+created_at_utc=%Y-%m-%dT%H:%M:%SZ' >> metadata.txt
        )
        (
            cd /source-media
            find . -type f -print0 | sort -z | xargs -0 -r sha256sum
        ) > /work/export/media.sha256

        # Encryption happens before bytes leave the backup container.
        restic backup /work/export /source-media \
            --host "$BACKUP_HOST_ID" --tag student-portal
        restic check
        if [ "${BACKUP_RETENTION_ENABLED:-0}" = "1" ]; then
            # The institute must approve retention/recovery objectives before
            # enabling pruning. This never runs on a failed backup.
            restic forget --host "$BACKUP_HOST_ID" --tag student-portal \
                --keep-daily 7 --keep-weekly 5 --keep-monthly 12 --prune
        fi
        printf 'Encrypted PostgreSQL + media backup completed.\n'
        ;;
    restore-drill)
        # Restore to an isolated CI/staging database whose DNS name is fixed.
        # Never accept a caller-supplied restore target or connect to db for writes.
        pg_isready -h restore-db -p 5432 -U "$PGUSER" -d "$PGDATABASE" >/dev/null ||
            fail "isolated restore-db is not running"
        restic check
        restic restore latest --host "$BACKUP_HOST_ID" \
            --tag student-portal --target /work/restore
        [ -s /work/restore/work/export/database.dump ] ||
            fail "no database dump in restored snapshot"
        (
            cd /work/restore/work/export
            sha256sum --check --status database.sha256
        ) || fail "restored PostgreSQL dump checksum failed"
        [ -d /work/restore/source-media ] ||
            fail "restored media directory missing"
        if [ -s /work/restore/work/export/media.sha256 ]; then
            (
                cd /work/restore/source-media
                sha256sum --check --status /work/restore/work/export/media.sha256
            ) || fail "restored media checksums failed"
        fi

        PGHOST=restore-db pg_restore --exit-on-error --no-owner --no-acl \
            --dbname "$PGDATABASE" /work/restore/work/export/database.dump
        table_count=$(PGHOST=restore-db psql -Atqc \
            "SELECT count(*) FROM pg_tables WHERE schemaname='public'" "$PGDATABASE")
        [ "$table_count" -gt 0 ] || fail "database restore has no public tables"
        migration=$(PGHOST=restore-db psql -Atqc \
            "SELECT version_num FROM alembic_version LIMIT 1" "$PGDATABASE")
        [ -n "$migration" ] || fail "database restore missing Alembic revision"
        printf 'Isolated PostgreSQL restore and media checksum verification passed.\n'
        ;;
    *)
        fail "usage: backup-entrypoint.sh {init|backup|restore-drill}"
        ;;
esac
