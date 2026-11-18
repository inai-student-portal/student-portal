"""SP-009 private resume lifecycle, role enforcement and moderation tests."""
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


class ResumeApiTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(id=11, email="student11@example.invalid", hashed_password="test",
                     full_name="Student One", role="student", is_active=True),
                User(id=12, email="student12@example.invalid", hashed_password="test",
                     full_name="Student Two", role="student", is_active=True),
                User(id=13, email="admin13@example.invalid", hashed_password="test",
                     full_name="Moderator", role="admin", is_active=True),
                User(id=14, email="teacher14@example.invalid", hashed_password="test",
                     full_name="Teacher", role="teacher", is_active=True),
            ])
        self.user_id = 11

        def override_db():
            with self.Session() as db:
                yield db

        def override_user():
            with self.Session() as db:
                return db.get(User, self.user_id)

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = override_user
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

        self.payload = {
            "full_name": "Student One",
            "city": "Bishkek",
            "linkedin": "https://www.linkedin.com/in/example",
            "github": "https://github.com/example",
            "education": [{"institution": "INAI", "degree": "Bachelor"}],
            "projects": [{"title": "Student Portal", "technologies": "Python"}],
            "experience": [{"organization": "University"}],
            "skills": {"programming": "Java, Python"},
            "consent_to_publish": False,
        }

    def test_teacher_cannot_read_submit_or_withdraw_student_resume(self):
        self.user_id = 14
        url = "/api/students/resume"
        self.assertEqual(self.client.get(url).status_code, 403)
        self.assertEqual(self.client.put(url, json=self.payload).status_code, 403)
        self.assertEqual(self.client.delete(url).status_code, 403)

    def test_resume_is_persisted_and_hidden_from_other_student(self):
        self.assertIsNone(self.client.get("/api/students/resume").json())
        created = self.client.put("/api/students/resume", json=self.payload)
        self.assertEqual(created.status_code, 200, created.text)
        self.assertEqual(created.json()["status"], "pending")
        self.assertEqual(created.json()["user_id"], 11)
        self.assertEqual(created.json()["projects"][0]["title"], "Student Portal")
        self.assertEqual(self.client.get("/api/students/resume").json()["id"], created.json()["id"])
        self.assertEqual(self.client.get("/api/admin/resumes").status_code, 403)
        self.user_id = 12
        self.assertIsNone(self.client.get("/api/students/resume").json())

    def test_only_admin_moderates_and_edit_resubmits_for_review(self):
        created = self.client.put("/api/students/resume", json=self.payload)
        resume_id = created.json()["id"]
        self.assertEqual(
            self.client.post(f"/api/admin/resumes/{resume_id}/review", json={"decision": "approve"}).status_code,
            403,
        )
        self.user_id = 13
        pending = self.client.get("/api/admin/resumes?review_status=pending")
        self.assertEqual(len(pending.json()), 1)
        approved = self.client.post(
            f"/api/admin/resumes/{resume_id}/review",
            json={"decision": "approve", "review_note": "Checked"},
        )
        self.assertEqual(approved.status_code, 200, approved.text)
        self.assertEqual(approved.json()["status"], "approved")
        self.assertEqual(
            self.client.post(f"/api/admin/resumes/{resume_id}/review",
                             json={"decision": "reject"}).status_code, 404
        )
        self.user_id = 11
        payload = dict(self.payload, city="Osh")
        changed = self.client.put("/api/students/resume", json=payload)
        self.assertEqual(changed.json()["status"], "pending")
        self.assertIsNone(changed.json()["review_note"])
        self.assertEqual(changed.json()["city"], "Osh")
        self.assertEqual(changed.json()["id"], resume_id)

        self.assertEqual(self.client.delete("/api/students/resume").status_code, 204)
        mine = self.client.get("/api/students/resume")
        self.assertEqual(mine.json()["status"], "withdrawn")
        self.assertFalse(mine.json()["consent_to_publish"])

    def test_validation_and_unauthorized_access(self):
        bad = dict(self.payload, full_name="A")
        self.assertEqual(self.client.put("/api/students/resume", json=bad).status_code, 422)
        bad = dict(self.payload, linkedin="javascript:alert(1)")
        self.assertEqual(self.client.put("/api/students/resume", json=bad).status_code, 422)
        self.user_id = 13
        self.assertEqual(
            self.client.post("/api/admin/resumes/500/review",
                             json={"decision": "publish"}).status_code, 422
        )
        app.dependency_overrides.pop(get_current_user)
        self.assertIn(self.client.get("/api/students/resume").status_code, (401, 403))


if __name__ == "__main__":
    unittest.main()
