"""Verify a pg_dump/pg_restore rehearsal using row counts and row digests.

Reads only; never exposes row values in logs. The script compares *all*
application and Alembic tables, including sequence-independent row content.
"""
import hashlib
import json
import os

from sqlalchemy import MetaData, Table, create_engine, inspect, select
from sqlalchemy.engine import make_url


def summarize(engine):
    inspector = inspect(engine)
    names = sorted(inspector.get_table_names())
    meta = MetaData()
    report = {}
    with engine.connect() as connection:
        for name in names:
            table = Table(name, meta, autoload_with=engine)
            digests = []
            for row in connection.execute(select(table)).mappings():
                encoded = json.dumps(
                    dict(row), sort_keys=True, default=str,
                    separators=(",", ":"), ensure_ascii=False
                ).encode("utf-8")
                digests.append(hashlib.sha256(encoded).hexdigest())
            digests.sort()
            overall = hashlib.sha256("".join(digests).encode("ascii")).hexdigest()
            report[name] = {"rows": len(digests), "digest": overall}
    return report


def main():
    url = os.environ["DATABASE_URL"]
    restore_database = os.environ.get("SP008_RESTORE_DB", "")
    if restore_database != "student_portal_restore":
        raise SystemExit("Refusing to inspect a restore without expected disposable database name")
    source_url = make_url(url)
    if source_url.get_backend_name() != "postgresql" or source_url.database != "student_portal":
        raise SystemExit("Refusing verification against unexpected source database")
    restore_url = source_url.set(database=restore_database)
    source = create_engine(source_url)
    restored = create_engine(restore_url)
    try:
        a = summarize(source)
        b = summarize(restored)
        if a != b:
            raise SystemExit(
                "FAILED: PostgreSQL restored database diverges from source. "
                f"Source tables={len(a)}, restored tables={len(b)}"
            )
        print(
            f"PASS: restored {len(a)} tables and "
            f"{sum(v['rows'] for v in a.values())} rows; digests match."
        )
    finally:
        source.dispose()
        restored.dispose()


if __name__ == "__main__":
    main()
