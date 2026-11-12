"""Search and pagination must cover every user, not only the first admin UI batch."""
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.utils.dependencies import get_current_user
import src.models


class UserSearchPaginationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                                    poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add(User(id=1, email="admin@example.org", hashed_password="fixture",
                        full_name="Test Admin", role="admin", is_active=True))
            for number in range(55):
                db.add(User(id=number + 2, email=f"student{number}@example.org",
                            hashed_password="fixture", full_name=f"Student {number}",
                            role="student", is_active=True))
            db.add(User(id=100, email="special.person@example.org", hashed_password="fixture",
                        full_name="Unique Person", role="teacher", is_active=True))

        def db_override():
            with self.Session() as db:
                yield db

        def user_override():
            with self.Session() as db:
                return db.get(User, 1)

        app.dependency_overrides[get_db] = db_override
        app.dependency_overrides[get_current_user] = user_override
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def test_stable_pagination_without_duplicates(self):
        first = self.client.get("/api/admin/users?limit=50")
        second = self.client.get("/api/admin/users?skip=50&limit=50")
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(second.status_code, 200, second.text)
        ids = [user["id"] for user in first.json() + second.json()]
        self.assertEqual(len(ids), 57)
        self.assertEqual(len(set(ids)), 57)
        self.assertEqual(ids, sorted(ids))

    def test_search_queries_whole_database_with_role_filter(self):
        response = self.client.get("/api/admin/users?search=UNIQUE&role=teacher&limit=50")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual([user["email"] for user in response.json()], ["special.person@example.org"])
        response = self.client.get("/api/admin/users?search=unique&role=student")
        self.assertEqual(response.json(), [])

    def test_sql_wildcards_are_literal_search_terms(self):
        response = self.client.get("/api/admin/users?search=%25")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), [])
        response = self.client.get("/api/admin/users?search=_")
        self.assertEqual(response.json(), [])


if __name__ == "__main__":
    unittest.main()
