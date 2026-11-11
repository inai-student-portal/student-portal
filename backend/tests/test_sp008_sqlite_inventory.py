"""Safe offline tests for the SQLite inventory and backup helpers."""
import os
from pathlib import Path
import sqlite3
import stat
import tempfile
import unittest

from scripts.sqlite_inventory import _read_only, inventory, create_backup


class SqliteInventoryTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.folder = Path(self.tmp.name)
        self.source = self.folder / "legacy.sqlite3"
        with sqlite3.connect(self.source) as db:
            db.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT)")
            db.execute("INSERT INTO users (email) VALUES (?)", ("private@example.invalid",))
            db.execute("CREATE TABLE news (id INTEGER PRIMARY KEY, title TEXT)")
            db.execute("INSERT INTO news (title) VALUES (?)", ("Test",))
            db.commit()

    def test_read_only_inventory_counts_without_values(self):
        with _read_only(self.source) as db:
            result = inventory(db)
            self.assertEqual(result["users"]["rows"], 1)
            self.assertEqual(result["news"]["columns"], ["id", "title"])
            self.assertNotIn("private@example.invalid", str(result))
            with self.assertRaises(sqlite3.OperationalError):
                db.execute("INSERT INTO users (email) VALUES ('forbidden')")

    def test_backup_preserves_data_and_uses_private_permissions(self):
        with _read_only(self.source) as db:
            backup = create_backup(db, self.source, self.folder / "snapshots")
            self.assertEqual(inventory(db), inventory(_read_only(backup)))
        self.assertTrue(backup.exists())
        self.assertEqual(stat.S_IMODE(backup.stat().st_mode), 0o600)
        self.assertEqual(stat.S_IMODE(backup.parent.stat().st_mode), 0o700)
        with sqlite3.connect(backup) as restored:
            self.assertEqual(
                restored.execute("SELECT email FROM users").fetchone()[0],
                "private@example.invalid"
            )
        with sqlite3.connect(self.source) as original:
            self.assertEqual(original.execute("SELECT COUNT(*) FROM users").fetchone()[0], 1)

    def test_missing_source_does_not_create_database(self):
        absent = self.folder / "never-existed.sqlite3"
        with self.assertRaises(FileNotFoundError):
            _read_only(absent)
        self.assertFalse(absent.exists())


if __name__ == "__main__":
    unittest.main()
