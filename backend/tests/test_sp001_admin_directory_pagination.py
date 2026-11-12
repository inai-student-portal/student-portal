"""Admin directory search must cover the full database and preserve older clients."""
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import src.models
from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.models.teacher import Teacher
from src.models.document import Document
from src.models.partner import Partner
from src.utils.dependencies import get_current_user


class DirectoryPaginationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add(User(id=1, email="admin@example.org", hashed_password="fixture",
                        full_name="Fixture Admin", role="admin", is_active=True))
            for i in range(105):
                db.add(Teacher(full_name=f"Teacher {i:03}", category="teacher", order=0, is_active=True))
                db.add(Document(title=f"Document {i:03}", category="forms",
                                file_path=f"/uploads/documents/test-{i}.pdf",
                                file_name=f"test-{i}.pdf", order=0))
                db.add(Partner(title=f"Partner {i:03}", order=0, is_active=True))

        def db_override():
            with self.Session() as db:
                yield db

        def current_user():
            with self.Session() as db:
                return db.get(User, 1)

        app.dependency_overrides[get_db] = db_override
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def test_teacher_page_search_and_order(self):
        first = self.client.get("/api/admin/teachers", params={"limit": 50}).json()
        second = self.client.get("/api/admin/teachers", params={"skip": 50, "limit": 50}).json()
        third = self.client.get("/api/admin/teachers", params={"skip": 100, "limit": 50}).json()
        ids = [row["id"] for row in first + second + third]
        self.assertEqual(len(ids), 105)
        self.assertEqual(len(set(ids)), 105)
        exact = self.client.get("/api/admin/teachers", params={"search": "Teacher 104", "category": "teacher"})
        self.assertEqual([row["full_name"] for row in exact.json()], ["Teacher 104"])
        self.assertEqual(self.client.get("/api/admin/teachers", params={"search": "_"}).json(), [])

    def test_documents_paging_opt_in_and_search(self):
        self.assertEqual(len(self.client.get("/api/admin/documents").json()), 105)
        ids = []
        for skip in (0, 50, 100):
            response = self.client.get("/api/admin/documents", params={"skip": skip, "limit": 50})
            self.assertEqual(response.status_code, 200, response.text)
            ids.extend(row["id"] for row in response.json())
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(ids), 105)
        exact = self.client.get("/api/admin/documents", params={"search": "Document 104", "category": "forms"})
        self.assertEqual([row["title"] for row in exact.json()], ["Document 104"])
        self.assertEqual(self.client.get("/api/admin/documents", params={"search": "%"}).json(), [])

    def test_partners_paging_opt_in_and_search(self):
        self.assertEqual(len(self.client.get("/api/admin/partners").json()), 105)
        ids = []
        for skip in (0, 50, 100):
            response = self.client.get("/api/admin/partners", params={"skip": skip, "limit": 50})
            self.assertEqual(response.status_code, 200, response.text)
            ids.extend(row["id"] for row in response.json())
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(ids), 105)
        exact = self.client.get("/api/admin/partners", params={"search": "Partner 104"})
        self.assertEqual([row["title"] for row in exact.json()], ["Partner 104"])
        self.assertEqual(self.client.get("/api/admin/partners", params={"search": "_"}).json(), [])
        self.assertEqual(self.client.get("/api/admin/partners", params={"limit": 101}).status_code, 422)


if __name__ == "__main__":
    unittest.main()
