"""Live disposable PostgreSQL transfer rehearsal using synthetic SQLite rows."""
import os
from pathlib import Path
import tempfile
import unittest

import sqlalchemy as sa
from sqlalchemy.orm import Session

from scripts.sqlite_to_postgres import MigrationError, migrate
from src.config.database import Base, engine
import src.models  # noqa: F401
from src.models.user import User
from src.models.club import Club
from src.models.club_membership import ClubMembership
from src.models.news import News


@unittest.skipUnless(os.getenv("SP008_TRANSFER_TEST") == "1", "requires disposable PostgreSQL")
class TransferIntegrationTests(unittest.TestCase):
    def test_full_transfer_with_json_foreign_keys_and_sequences(self):
        with tempfile.TemporaryDirectory() as temp:
            source_file = Path(temp) / "synthetic.sqlite3"
            sqlite_engine = sa.create_engine("sqlite:///" + str(source_file))
            try:
                Base.metadata.create_all(sqlite_engine)
                with Session(sqlite_engine) as session:
                    session.add(User(
                        id=42, email="test@example.invalid", full_name="Fixture User",
                        hashed_password="test-placeholder-hash", role="student",
                    ))
                    session.add(Club(id=14, name="Synthetic club", slug="synthetic",
                                     activities=["Study", "Sports"], benefits=["Demo"]))
                    session.add(News(id=7, title="Test article", slug="test-news",
                                     content="Synthetic only", tags=["example", "testing"]))
                    session.add(ClubMembership(id=8, user_id=42, club_id=14, status="pending"))
                    session.commit()
                url = os.environ["DATABASE_URL"]
                preview = migrate(source_file, url)
                self.assertEqual(preview["mode"], "dry-run")
                self.assertEqual(preview["total_rows"], 4)

                output = migrate(source_file, url, apply=True,
                                 backup_dir=Path(temp) / "backups",
                                 confirm_target_db="student_portal")
                self.assertTrue(output["applied"])
                self.assertEqual(output["total_rows"], 4)
                self.assertTrue(Path(output["backup_path"]).exists())

                with engine.connect() as conn:
                    club = conn.execute(
                        sa.text("SELECT activities FROM clubs WHERE id = 14")
                    ).scalar_one()
                    self.assertEqual(club, ["Study", "Sports"])
                    self.assertEqual(conn.execute(
                        sa.text("SELECT COUNT(*) FROM club_memberships")
                    ).scalar_one(), 1)
                    self.assertEqual(conn.execute(
                        sa.text("SELECT tags FROM news WHERE id = 7")
                    ).scalar_one(), ["example", "testing"])

                with self.assertRaises(MigrationError):
                    migrate(source_file, url)
                with engine.begin() as conn:
                    id_from_sequence = conn.execute(sa.text(
                        "INSERT INTO users (email, hashed_password, full_name) "
                        "VALUES ('sequence@example.invalid', 'test', 'Next') RETURNING id"
                    )).scalar_one()
                    self.assertGreater(id_from_sequence, 42)
            finally:
                sqlite_engine.dispose()


if __name__ == "__main__":
    unittest.main()
