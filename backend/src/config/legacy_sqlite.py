"""Safe, narrow compatibility upgrade for pre-Alembic local SQLite databases.

Production PostgreSQL migrations are managed exclusively by Alembic.
Only two known additive legacy columns may be upgraded here. Before the
first ALTER TABLE, a SQLite online snapshot is verified in a private folder.
"""
from pathlib import Path
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine, make_url

from scripts.sqlite_inventory import _read_only, create_backup


LEGACY_COLUMNS = {
    "users": ("auth_version", "ALTER TABLE users ADD COLUMN auth_version INTEGER NOT NULL DEFAULT 0"),
    "club_memberships": ("contact", "ALTER TABLE club_memberships ADD COLUMN contact VARCHAR(128)"),
}


def upgrade_legacy_sqlite(engine: Engine, database_url: str) -> Path | None:
    url = make_url(database_url)
    if url.get_backend_name() != "sqlite":
        return None
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    missing = [
        statement for table, (column, statement) in LEGACY_COLUMNS.items()
        if table in tables and column not in {c["name"] for c in inspector.get_columns(table)}
    ]
    if not missing:
        return None

    source = Path(url.database or "")
    if not url.database or url.database == ":memory:":
        raise RuntimeError("Cannot safely upgrade an in-memory legacy SQLite schema")
    source = source.expanduser().resolve(strict=True)
    # This is intentionally a private, ignored directory, not uploads/ or public static.
    backup_dir = source.parent / "private_backups" / "sqlite"
    with _read_only(source) as connection:
        backup = create_backup(connection, source, backup_dir)

    with engine.begin() as connection:
        for statement in missing:
            connection.execute(text(statement))
    return backup
