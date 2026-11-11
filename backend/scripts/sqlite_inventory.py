"""Read-only SQLite inventory with an optional consistent online backup.

No table contents, passwords, email addresses or other personal data are printed.
The source is opened in SQLite read-only mode. Backup uses SQLite's backup API
(including changes committed in WAL files), not an unsafe file-system copy.
"""
import argparse
import json
import os
from pathlib import Path
import secrets
import sqlite3
from datetime import datetime, timezone


def _read_only(path: Path) -> sqlite3.Connection:
    path = path.expanduser().resolve(strict=True)
    if not path.is_file():
        raise ValueError("Source must be an existing SQLite file")
    return sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)


def _identifier(name: str) -> str:
    return '"' + name.replace('"', '""') + '"'


def inventory(connection: sqlite3.Connection) -> dict:
    check = connection.execute("PRAGMA quick_check").fetchone()[0]
    if check != "ok":
        raise ValueError("SQLite integrity check failed; stop and preserve the original")
    names = [row[0] for row in connection.execute(
        "SELECT name FROM sqlite_master WHERE type='table' "
        "AND name NOT LIKE 'sqlite_%' ORDER BY name"
    )]
    result = {}
    for name in names:
        count = connection.execute("SELECT COUNT(*) FROM " + _identifier(name)).fetchone()[0]
        columns = [row[1] for row in connection.execute(
            "PRAGMA table_info(" + _identifier(name) + ")"
        )]
        result[name] = {"rows": count, "columns": columns}
    return result


def create_backup(source: sqlite3.Connection, source_path: Path, directory: Path) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    # Backups contain user data. Do not write a world-readable file or overwrite one.
    os.chmod(directory, 0o700)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    path = directory / f"{source_path.stem}-{stamp}-{secrets.token_hex(4)}.sqlite3"
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    os.close(fd)
    try:
        with sqlite3.connect(path) as destination:
            source.backup(destination)
        with _read_only(path) as check:
            if inventory(check) != inventory(source):
                raise RuntimeError("Backup verification failed: database schema or counts differ")
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return path


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect a local SQLite file without changing it")
    parser.add_argument("--source", type=Path, required=True, help="Existing SQLite file")
    parser.add_argument("--backup-dir", type=Path, help="Optional directory for private verified SQLite backup")
    args = parser.parse_args()
    source_path = args.source.expanduser().resolve(strict=True)
    with _read_only(source_path) as connection:
        tables = inventory(connection)
        backup = create_backup(connection, source_path, args.backup_dir) if args.backup_dir else None
    report = {
        "source_path": str(source_path),
        "source_bytes": source_path.stat().st_size,
        "tables": tables,
        "total_rows": sum(x["rows"] for x in tables.values()),
        "backup_path": str(backup) if backup else None,
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
