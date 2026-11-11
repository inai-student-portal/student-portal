"""Guarded, loss-checked migration of a legacy SQLite snapshot to empty PostgreSQL.

Usage from backend/:
    python -m scripts.sqlite_to_postgres --source ./student_portal.db
    python -m scripts.sqlite_to_postgres --source ./student_portal.db \
      --apply --backup-dir /private/snapshots --confirm-target-db student_portal

DATABASE_URL must be a PostgreSQL URL. Default mode is read-only dry run.
Never copy unapproved personal data or run against a nonempty target database.
"""
import argparse
from datetime import date, datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import sqlite3

import sqlalchemy as sa
from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy.engine import make_url

from scripts.sqlite_inventory import _read_only, create_backup, inventory
from src.config.database import Base
import src.models  # noqa: F401: register all SQLAlchemy tables


class MigrationError(RuntimeError):
    """Safe-to-print error without sensitive row contents."""


def _quote(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def _coerce(column, value):
    if value is None:
        return None
    if isinstance(column.type, sa.JSON):
        return json.loads(value) if isinstance(value, str) else value
    if isinstance(column.type, sa.DateTime):
        return datetime.fromisoformat(value.replace("Z", "+00:00")) if isinstance(value, str) else value
    if isinstance(column.type, sa.Date):
        return date.fromisoformat(value) if isinstance(value, str) else value
    if isinstance(column.type, sa.Boolean):
        return bool(value)
    return value


def _canonical(table, row):
    result = {}
    for column in table.columns:
        value = _coerce(column, row[column.name])
        if isinstance(value, datetime):
            if column.type.timezone:
                # SQLite has no TZ type; assume preexisting local timestamps are UTC.
                # A different historical timezone needs an explicit migration policy.
                value = (value.replace(tzinfo=timezone.utc) if value.tzinfo is None
                         else value.astimezone(timezone.utc))
            result[column.name] = value.isoformat()
        elif isinstance(value, date):
            result[column.name] = value.isoformat()
        else:
            result[column.name] = value
    return json.dumps(result, sort_keys=True, separators=(",", ":"),
                      default=str, ensure_ascii=False).encode("utf-8")


def _digest(rows, table):
    digest = hashlib.sha256()
    count = 0
    for row in rows:
        digest.update(_canonical(table, row))
        digest.update(b"\n")
        count += 1
    return count, digest.hexdigest()


def _source_rows(db, table):
    cursor = db.execute("SELECT * FROM " + _quote(table.name) + " ORDER BY id")
    for raw in cursor:
        values = dict(raw)
        yield {col.name: _coerce(col, values[col.name]) for col in table.columns}


def _target_rows(connection, table):
    for row in connection.execute(sa.select(table).order_by(table.c.id)).mappings():
        yield row


def _preflight(source, connection):
    info = inventory(source)
    known = set(Base.metadata.tables)
    present = set(info)
    unexpected = present - known - {"alembic_version"}
    if unexpected:
        raise MigrationError(
            "Legacy SQLite has unrecognized tables; manual data mapping required "
            f"(count={len(unexpected)})."
        )

    actual = set(sa.inspect(connection).get_table_names())
    if actual != known | {"alembic_version"}:
        raise MigrationError("Destination schema does not match expected migrated Alembic baseline")

    expected_revision = ScriptDirectory.from_config(Config("alembic.ini")).get_current_head()
    revision = connection.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one()
    if revision != expected_revision:
        raise MigrationError("Destination Alembic revision is not at head")

    for name in sorted(present & known):
        expected_columns = {column.name for column in Base.metadata.tables[name].columns}
        source_columns = set(info[name]["columns"])
        if expected_columns != source_columns:
            raise MigrationError(f"SQLite column mismatch in table {name}; explicit mapping required")

    # Always refuse occupied targets, even if dry-run appears otherwise successful.
    for name in sorted(known):
        table = Base.metadata.tables[name]
        if connection.execute(sa.select(sa.func.count()).select_from(table)).scalar_one() != 0:
            raise MigrationError("Destination contains application rows. Nothing was overwritten.")

    return info


def _load_snapshot(source, connection, info):
    # Exclusive locks disallow concurrent application writes between emptiness
    # checks, insert/verification, and commit.
    for name in sorted(Base.metadata.tables):
        connection.execute(sa.text("LOCK TABLE " + _quote(name) + " IN EXCLUSIVE MODE"))
    _preflight(source, connection)

    imported = {}
    for table in Base.metadata.sorted_tables:  # respects foreign-key dependencies
        name = table.name
        if name not in info or info[name]["rows"] == 0:
            imported[name] = 0
            continue

        source_count, source_digest = _digest(_source_rows(source, table), table)
        batch = []
        for row in _source_rows(source, table):
            batch.append(row)
            if len(batch) == 500:
                connection.execute(sa.insert(table), batch)
                batch.clear()
        if batch:
            connection.execute(sa.insert(table), batch)

        target_count, target_digest = _digest(_target_rows(connection, table), table)
        if (source_count, source_digest) != (target_count, target_digest):
            raise MigrationError(f"Row-count/content verification failed for {name}; transaction rolled back")
        imported[name] = target_count

        # Preserve explicit SQLite primary keys and keep the PostgreSQL identity
        # sequence beyond the largest imported ID.
        max_id = connection.execute(sa.select(sa.func.max(table.c.id))).scalar_one()
        sequence = connection.execute(
            sa.text("SELECT pg_get_serial_sequence(:relation, 'id')"),
            {"relation": f"public.{name}"},
        ).scalar_one_or_none()
        if sequence and max_id is not None:
            connection.execute(
                sa.text("SELECT setval(CAST(:sequence AS regclass), :last_id, true)"),
                {"sequence": sequence, "last_id": int(max_id)},
            )
    return imported


def migrate(source_file: Path, destination_url: str, *, apply=False,
            backup_dir=None, confirm_target_db=None):
    source_file = source_file.expanduser().resolve(strict=True)
    if not source_file.is_file():
        raise MigrationError("Source must be a readable SQLite file")

    url = make_url(destination_url)
    if url.get_backend_name() != "postgresql" or not url.database:
        raise MigrationError("DATABASE_URL must point to a PostgreSQL database")
    if apply and (not backup_dir or confirm_target_db != url.database):
        raise MigrationError("Apply requires --backup-dir and exact --confirm-target-db")

    engine = sa.create_engine(destination_url)
    try:
        with _read_only(source_file) as source:
            source.row_factory = sqlite3.Row
            with engine.connect() as conn:
                info = _preflight(source, conn)
            counts = {name: info.get(name, {}).get("rows", 0)
                      for name in sorted(Base.metadata.tables)}
            if not apply:
                return {"mode": "dry-run", "tables": counts,
                        "total_rows": sum(counts.values()), "applied": False}

            # Copy the live database using SQLite's backup API before writing
            # anything to PostgreSQL. Migrate from this immutable snapshot.
            backup = create_backup(source, source_file, Path(backup_dir))
        with _read_only(backup) as snapshot:
            snapshot.row_factory = sqlite3.Row
            with engine.begin() as connection:
                info = _preflight(snapshot, connection)
                imported = _load_snapshot(snapshot, connection, info)
        return {"mode": "applied", "tables": imported,
                "total_rows": sum(imported.values()), "applied": True,
                "backup_path": str(backup)}
    finally:
        engine.dispose()


def main():
    parser = argparse.ArgumentParser(description="Guarded SQLite to PostgreSQL migration")
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--apply", action="store_true", help="Write after verified SQLite backup")
    parser.add_argument("--backup-dir", type=Path)
    parser.add_argument("--confirm-target-db", help="Must exactly match destination database")
    args = parser.parse_args()

    url = os.environ.get("DATABASE_URL", "")
    if not url:
        parser.error("DATABASE_URL environment variable is required")
    try:
        result = migrate(args.source, url, apply=args.apply,
                         backup_dir=args.backup_dir,
                         confirm_target_db=args.confirm_target_db)
    except (MigrationError, ValueError, sqlite3.Error, sa.exc.SQLAlchemyError) as error:
        # SQLAlchemy errors can contain parameter values from private rows:
        # intentionally omit detailed tracebacks and database URL credentials.
        raise SystemExit("Migration blocked or failed safely. Verify schemas, "
                         "empty destination, backups and connection settings.") from None
    print(json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
