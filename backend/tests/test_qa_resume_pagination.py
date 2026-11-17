"""Ensure moderation remains usable when more than 200 applications exist."""
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.models.resume import Resume
from src.utils.dependencies import get_current_user


class ResumePaginationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            moderator = User(
                id=1, email="qa-reviewer@example.invalid", hashed_password="unused",
                full_name="Reviewer", role="resume_moderator", is_active=True,
            )
            db.add(moderator)
            db.flush()
            for i in range(205):
                db.add(User(
                    id=1000+i, email=f"student{i}@example.invalid", hashed_password="unused",
                    full_name=f"Student {i}", role="student", is_active=True,
                ))
                db.add(Resume(
                    user_id=1000+i, full_name=f"Student {i}", city="Bishkek",
                    status="pending", consent_to_publish=False,
                    education=[], projects=[], experience=[], skills={},
                ))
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

    def test_all_205_resumes_reachable_without_duplicates(self):
        ids = []
        for skip, expected in [(0, 100), (100, 100), (200, 5)]:
            response = self.client.get(
                f"/api/admin/resumes?review_status=pending&skip={skip}&limit=100"
            )
            self.assertEqual(response.status_code, 200, response.text)
            batch = response.json()
            self.assertEqual(len(batch), expected)
            ids.extend(record["id"] for record in batch)
        self.assertEqual(len(set(ids)), 205)
        self.assertEqual(len(ids), 205)

    def test_invalid_pagination_is_rejected(self):
        for query in ("skip=-1", "limit=0", "limit=201"):
            response = self.client.get(f"/api/admin/resumes?{query}")
            self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
