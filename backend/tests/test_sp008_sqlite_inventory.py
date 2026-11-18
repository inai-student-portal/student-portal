"""Safe offline tests for the SQLite inventory and backup helpers."""
import os
from pathlib import Path
import sqlite3
import stat
import tempfile
import unittest

from scripts.sqlite_inventory import _read_only, inventory, create_backup
from sqlalchemy import create_engine, inspect
from src.config.legacy_sqlite import upgrade_legacy_sqlite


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

    def test_upgrade_existing_sqlite_adds_partial_index_and_keeps_history(self):
        with sqlite3.connect(self.source) as db:
            db.execute(
                "CREATE TABLE club_memberships "
                "(id INTEGER PRIMARY KEY, user_id INTEGER, club_id INTEGER, "
                "status TEXT, contact TEXT)"
            )
            db.execute("INSERT INTO club_memberships (user_id,club_id,status) VALUES (7,9,'left')")
            db.commit()
        engine = create_engine("sqlite:///" + str(self.source))
        try:
            backup = upgrade_legacy_sqlite(engine, str(engine.url))
            self.assertIsNotNone(backup)
            self.assertTrue(backup.exists())
            names = {item["name"] for item in inspect(engine).get_indexes("club_memberships")}
            self.assertIn("uq_club_member_open_application", names)
            self.assertIsNone(upgrade_legacy_sqlite(engine, str(engine.url)))
            with sqlite3.connect(self.source) as db:
                db.execute("INSERT INTO club_memberships (user_id,club_id,status) VALUES (7,9,'pending')")
                db.commit()
                with self.assertRaises(sqlite3.IntegrityError):
                    db.execute("INSERT INTO club_memberships (user_id,club_id,status) VALUES (7,9,'active')")
                db.rollback()
                self.assertEqual(
                    db.execute("SELECT COUNT(*) FROM club_memberships WHERE user_id=7").fetchone()[0],
                    2,
                )
        finally:
            engine.dispose()

    def test_duplicate_legacy_open_applications_block_upgrade_without_mutation(self):
        with sqlite3.connect(self.source) as db:
            db.execute(
                "CREATE TABLE club_memberships "
                "(id INTEGER PRIMARY KEY, user_id INTEGER, club_id INTEGER, "
                "status TEXT)"
            )
            db.executemany(
                "INSERT INTO club_memberships (user_id,club_id,status) VALUES (7,9,?)",
                [("pending",), ("active",)],
            )
            db.commit()
        engine = create_engine("sqlite:///" + str(self.source))
        try:
            with self.assertRaisesRegex(RuntimeError, "Duplicate open club applications"):
                upgrade_legacy_sqlite(engine, str(engine.url))
            self.assertNotIn(
                "uq_club_member_open_application",
                {x["name"] for x in inspect(engine).get_indexes("club_memberships")},
            )
            with sqlite3.connect(self.source) as db:
                self.assertEqual(db.execute("SELECT count(*) FROM club_memberships").fetchone()[0], 2)
        finally:
            engine.dispose()


if __name__ == "__main__":
    unittest.main()
