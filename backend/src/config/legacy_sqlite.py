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
    "news": [
        ("translations", "ALTER TABLE news ADD COLUMN translations JSON"),
        ("related_ids", "ALTER TABLE news ADD COLUMN related_ids JSON"),
    ],
    "events": [
        ("translations", "ALTER TABLE events ADD COLUMN translations JSON"),
        ("organizer_teacher_id", "ALTER TABLE events ADD COLUMN organizer_teacher_id INTEGER"),
    ],
    "clubs": [
        ("leader_teacher_id", "ALTER TABLE clubs ADD COLUMN leader_teacher_id INTEGER"),
    ],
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
    # create_all() does not install a missing index on an existing table.
    index_name = "uq_club_member_open_application"
    missing_index = "club_memberships" in tables and index_name not in {
        item["name"] for item in inspector.get_indexes("club_memberships")
    }
    if missing_index:
        club_columns = {item["name"] for item in inspector.get_columns("club_memberships")}
        if not {"user_id", "club_id", "status"}.issubset(club_columns):
            raise RuntimeError("Legacy club_memberships lacks fields needed for the unique index")
        with engine.connect() as connection:
            duplicate = connection.execute(text(
                "SELECT user_id, club_id FROM club_memberships "
                "WHERE status IN ('pending', 'active') "
                "GROUP BY user_id, club_id HAVING COUNT(*) > 1 LIMIT 1"
            )).first()
        if duplicate:
            raise RuntimeError(
                "Duplicate open club applications found in legacy SQLite. "
                "Resolve the conflicting records before retrying startup."
            )
    if not missing and not missing_index:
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
        if missing_index:
            connection.execute(text(
                "CREATE UNIQUE INDEX uq_club_member_open_application "
                "ON club_memberships (user_id, club_id) "
                "WHERE status IN ('pending', 'active')"
            ))
    return backup
