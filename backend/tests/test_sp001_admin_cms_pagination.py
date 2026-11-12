"""Admin CMS lists: paginated search must not silently omit the 101st record."""
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import src.models
from src.config.database import Base, get_db
from src.main import app
from src.models.page import Page
from src.models.program import Program
from src.models.user import User
from src.utils.dependencies import get_current_user


class AdminCmsPaginationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add(User(id=1, email="admin@sample.org", hashed_password="test",
                        full_name="CMS Admin", role="admin", is_active=True))
            for i in range(105):
                db.add(Page(title=f"Article {i:03}", slug=f"article-{i:03}",
                            is_published=(i % 2 == 0), is_active=True))
                db.add(Program(title=f"Program {i:03}", slug=f"program-{i:03}",
                               description="Institutional program", category="bachelor",
                               is_active=True, is_published=False))

        def override_db():
            with self.Session() as db:
                yield db

        def override_user():
            with self.Session() as db:
                return db.get(User, 1)

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = override_user
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def test_pages_search_full_table_and_stable_offsets(self):
        first = self.client.get("/api/admin/pages", params={"skip": 0, "limit": 100})
        second = self.client.get("/api/admin/pages", params={"skip": 100, "limit": 100})
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(second.status_code, 200, second.text)
        ids = [row["id"] for row in first.json() + second.json()]
        self.assertEqual(len(ids), 105)
        self.assertEqual(len(set(ids)), 105)
        later = self.client.get("/api/admin/pages", params={"search": "Article 104"})
        self.assertEqual([r["title"] for r in later.json()], ["Article 104"])
        self.assertEqual(self.client.get("/api/admin/pages",
                                          params={"search": "%"}).json(), [])
        self.assertEqual(self.client.get("/api/admin/pages",
                                          params={"search": "_"}).json(), [])
        self.assertEqual(self.client.get("/api/admin/pages",
                                         params={"search": "x" * 121}).status_code, 422)

    def test_programs_optional_paging_preserves_existing_calls(self):
        old = self.client.get("/api/admin/programs")
        self.assertEqual(old.status_code, 200, old.text)
        self.assertEqual(len(old.json()), 105)
        first = self.client.get("/api/admin/programs", params={"skip": 0, "limit": 50})
        second = self.client.get("/api/admin/programs", params={"skip": 50, "limit": 50})
        third = self.client.get("/api/admin/programs", params={"skip": 100, "limit": 50})
        ids = [row["id"] for res in (first, second, third) for row in res.json()]
        self.assertEqual(len(ids), 105)
        self.assertEqual(len(set(ids)), 105)
        matched = self.client.get("/api/admin/programs",
                                  params={"search": "Program 104", "category": "bachelor"})
        self.assertEqual([r["title"] for r in matched.json()], ["Program 104"])
        self.assertEqual(self.client.get("/api/admin/programs",
                                          params={"search": "%"}).json(), [])
        self.assertEqual(self.client.get("/api/admin/programs",
                                          params={"limit": 101}).status_code, 422)


if __name__ == "__main__":
    unittest.main()
