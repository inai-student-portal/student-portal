"""Integration checks for the SP-008 Alembic-managed PostgreSQL schema.

Executed only by the postgres job with SP008_POSTGRES_TEST=1. It never
alters an existing customer's SQLite database.
"""
import os
import unittest

import sqlalchemy as sa
from alembic.config import Config
from alembic.script import ScriptDirectory

from src.config.database import Base, engine, SessionLocal
import src.models  # noqa: F401 - register every ORM model
from src.models.user import User
from src.models.club import Club
from src.models.club_membership import ClubMembership


@unittest.skipUnless(os.getenv("SP008_POSTGRES_TEST") == "1", "requires isolated test PostgreSQL")
class PostgresMigrationsTest(unittest.TestCase):
    def test_migration_head_and_all_orm_tables(self):
        self.assertEqual(engine.dialect.name, "postgresql")
        inspector = sa.inspect(engine)
        actual = set(inspector.get_table_names())
        expected = set(Base.metadata.tables)
        self.assertEqual(expected - actual, set(), f"Missing tables: {expected - actual}")
        # New security features add migration-backed tables. Check the actual
        # metadata/migration match rather than freezing an obsolete table count.
        self.assertGreaterEqual(len(expected), 13)
        self.assertIn("login_attempts", actual)

        with engine.connect() as connection:
            version = connection.execute(sa.text("SELECT version_num FROM alembic_version")).scalar_one()
        script = ScriptDirectory.from_config(Config("alembic.ini"))
        self.assertEqual(version, script.get_current_head())

    def test_insert_read_update_delete(self):
        email = "sp008-ci-check@example.invalid"
        with SessionLocal.begin() as session:
            new_user = User(
                email=email,
                hashed_password="integration-test-placeholder-not-real-password",
                full_name="SP008 CI",
                role="student",
                is_active=True,
            )
            session.add(new_user)
            session.flush()
            user_id = new_user.id
        with SessionLocal.begin() as session:
            user = session.get(User, user_id)
            self.assertEqual(user.email, email)
            user.full_name = "SP008 updated"
        with SessionLocal.begin() as session:
            user = session.get(User, user_id)
            self.assertEqual(user.full_name, "SP008 updated")
            session.delete(user)
        with SessionLocal() as session:
            self.assertIsNone(session.get(User, user_id))


    def test_open_membership_uniqueness_is_enforced_by_postgres(self):
        """A concurrent second insert must fail at the database boundary."""
        indexes = {entry["name"] for entry in sa.inspect(engine).get_indexes("club_memberships")}
        self.assertIn("uq_club_member_open_application", indexes)

        with SessionLocal() as session:
            student = User(
                email="sp008-open-member@example.invalid",
                hashed_password="integration-placeholder",
                full_name="SP008 Member", role="student", is_active=True,
            )
            club = Club(name="SP008 Temporary Club", slug="sp008-open-member",
                        is_active=True)
            session.add_all([student, club])
            session.flush()
            session.add(ClubMembership(user_id=student.id, club_id=club.id, status="pending"))
            session.flush()

            # Savepoint absorbs the integrity failure without losing the
            # surrounding fixture. Roll back the whole fixture afterward.
            with self.assertRaises(sa.exc.IntegrityError):
                with session.begin_nested():
                    session.add(ClubMembership(
                        user_id=student.id, club_id=club.id, status="active"
                    ))
                    session.flush()
            session.rollback()



if __name__ == "__main__":
    unittest.main()
