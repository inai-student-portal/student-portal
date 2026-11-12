"""Safe, narrow compatibility upgrade for pre-Alembic local SQLite databases.

Production PostgreSQL migrations are managed exclusively by Alembic.
Only explicitly listed additive legacy columns may be upgraded here. Before
the first ALTER TABLE, a SQLite online snapshot is verified in a private folder.
"""
from pathlib import Path
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine, make_url

from scripts.sqlite_inventory import _read_only, create_backup


LEGACY_COLUMNS = {
    "users": [
        ("auth_version", "ALTER TABLE users ADD COLUMN auth_version INTEGER NOT NULL DEFAULT 0"),
        ("must_change_password", "ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT 0"),
        ("mfa_enabled", "ALTER TABLE users ADD COLUMN mfa_enabled BOOLEAN NOT NULL DEFAULT 0"),
        ("mfa_secret_encrypted", "ALTER TABLE users ADD COLUMN mfa_secret_encrypted VARCHAR(512)"),
        ("mfa_pending_secret_encrypted", "ALTER TABLE users ADD COLUMN mfa_pending_secret_encrypted VARCHAR(512)"),
        ("mfa_pending_created_at", "ALTER TABLE users ADD COLUMN mfa_pending_created_at DATETIME"),
        ("mfa_last_counter", "ALTER TABLE users ADD COLUMN mfa_last_counter INTEGER"),
        ("mfa_recovery_hashes", "ALTER TABLE users ADD COLUMN mfa_recovery_hashes JSON"),
    ],
    "club_memberships": [
        ("contact", "ALTER TABLE club_memberships ADD COLUMN contact VARCHAR(128)"),
    ],
}


def upgrade_legacy_sqlite(engine: Engine, database_url: str) -> Path | None:
    url = make_url(database_url)
    if url.get_backend_name() != "sqlite":
        return None
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    missing = [
        statement
        for table, columns in LEGACY_COLUMNS.items()
        if table in tables
        for column, statement in columns
        if column not in {item["name"] for item in inspector.get_columns(table)}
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
