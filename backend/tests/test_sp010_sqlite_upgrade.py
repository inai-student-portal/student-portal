"""Regression: additive upgrade of a populated legacy SQLite DB retains data."""
import sqlite3
import tempfile
from pathlib import Path
import unittest

from sqlalchemy import create_engine, inspect, text

from src.config.legacy_sqlite import upgrade_legacy_sqlite


class LegacySqliteUpgradeTests(unittest.TestCase):
    def test_old_schema_is_backed_up_and_upgraded_without_deleting_rows(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "student_portal.db"
            with sqlite3.connect(path) as db:
                db.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT)")
                db.execute("CREATE TABLE club_memberships (id INTEGER PRIMARY KEY, user_id INTEGER, club_id INTEGER, status TEXT)")
                db.execute("INSERT INTO users (id, email) VALUES (1, ?)", ("student@example.org",))
                db.execute("INSERT INTO club_memberships (id, user_id, club_id, status) VALUES (3, 1, 7, 'pending')")
                db.commit()
            url = "sqlite:///" + str(path)
            engine = create_engine(url)
            try:
                backup = upgrade_legacy_sqlite(engine, url)
                self.assertIsNotNone(backup)
                self.assertTrue(backup.exists())
                columns = {x["name"] for x in inspect(engine).get_columns("users")}
                self.assertIn("auth_version", columns)
                self.assertIn("must_change_password", columns)
                columns = {x["name"] for x in inspect(engine).get_columns("club_memberships")}
                self.assertIn("contact", columns)
                self.assertIn(
                    "uq_club_member_open_application",
                    {index["name"] for index in inspect(engine).get_indexes("club_memberships")},
                )
                with engine.connect() as connection:
                    self.assertEqual(connection.execute(text(
                        "SELECT id, email, auth_version, must_change_password FROM users"
                    )).one(), (1, "student@example.org", 0, 0))
                    self.assertEqual(connection.execute(text(
                        "SELECT id, user_id, club_id, status, contact FROM club_memberships"
                    )).one(), (3, 1, 7, "pending", None))
                self.assertIsNone(upgrade_legacy_sqlite(engine, url))
                with sqlite3.connect(backup) as old_db:
                    self.assertNotIn(
                        "auth_version",
                        [row[1] for row in old_db.execute("PRAGMA table_info(users)")],
                    )
                    self.assertEqual(
                        old_db.execute("SELECT email FROM users").fetchone()[0],
                        "student@example.org",
                    )
            finally:
                engine.dispose()


    def test_incomplete_membership_schema_fails_closed_without_data_loss(self):
        # A table without club_id/status cannot be upgraded by inventing values.
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "student_portal.db"
            with sqlite3.connect(path) as db:
                db.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT)")
                db.execute("CREATE TABLE club_memberships (id INTEGER PRIMARY KEY, user_id INTEGER)")
                db.execute("INSERT INTO users VALUES (1, 'student@example.org')")
                db.execute("INSERT INTO club_memberships VALUES (3, 1)")
                db.commit()
            url = "sqlite:///" + str(path)
            engine = create_engine(url)
            try:
                with self.assertRaisesRegex(RuntimeError, "lacks fields needed"):
                    upgrade_legacy_sqlite(engine, url)
                with sqlite3.connect(path) as db:
                    self.assertEqual(db.execute("SELECT id, user_id FROM club_memberships").fetchone(), (3, 1))
                    self.assertNotIn("auth_version", [row[1] for row in db.execute("PRAGMA table_info(users)")])
            finally:
                engine.dispose()


if __name__ == "__main__":
    unittest.main()
