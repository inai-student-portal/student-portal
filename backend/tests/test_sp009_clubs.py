"""SP-009 club request contract: student, admin, duplicates, persistence and denial."""
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.models.club import Club
from src.models.club_membership import ClubMembership
from src.utils.dependencies import get_current_user


class ClubApplicationTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(id=1, email="student@example.invalid", hashed_password="test",
                     full_name="Student", role="student", is_active=True),
                User(id=2, email="admin@example.invalid", hashed_password="test",
                     full_name="Admin", role="admin", is_active=True),
                User(id=3, email="other@example.invalid", hashed_password="test",
                     full_name="Other", role="student", is_active=True),
                Club(id=9, name="Science club", slug="science", is_active=True),
                Club(id=10, name="Inactive club", slug="inactive", is_active=False),
            ])
        self.identity = 1
        def override_db():
            with self.Session() as db:
                yield db
        def current_user():
            with self.Session() as db:
                return db.get(User, self.identity)
        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = current_user
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def test_pending_cannot_double_submit_and_admin_controls_approval(self):
        first = self.client.post("/api/clubs/join", json={
            "club_id": 9, "contact": "@student_demo",
        })
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(first.json()["status"], "pending")
        self.assertEqual(first.json()["contact"], "@student_demo")
        self.assertEqual(self.client.post("/api/clubs/join", json={"club_id": 9}).status_code, 409)
        mine = self.client.get("/api/clubs/my-clubs")
        self.assertEqual([c["status"] for c in mine.json()], ["pending"])
        self.assertEqual(self.client.get("/api/clubs/admin/applications").status_code, 403)

        self.identity = 2
        waiting = self.client.get("/api/clubs/admin/applications")
        self.assertEqual(waiting.status_code, 200)
        self.assertEqual(len(waiting.json()), 1)
        self.assertEqual(waiting.json()[0]["user_id"], 1)
        self.assertEqual(waiting.json()[0]["student_name"], "Student")
        reviewed = self.client.post(
            f"/api/clubs/admin/applications/{first.json()['id']}/approve"
        )
        self.assertEqual(reviewed.status_code, 200, reviewed.text)
        self.assertEqual(reviewed.json()["status"], "active")

        self.identity = 1
        self.assertEqual(self.client.get("/api/clubs/my-clubs").json()[0]["status"], "active")
        self.assertEqual(self.client.post("/api/clubs/join", json={"club_id": 9}).status_code, 409)
        self.assertEqual(self.client.delete("/api/clubs/leave/9").status_code, 200)
        self.assertEqual(self.client.get("/api/clubs/my-clubs").json(), [])

    def test_owner_may_cancel_pending_but_not_another_students_application(self):
        created = self.client.post("/api/clubs/join", json={"club_id": 9, "contact": "+996555123456"})
        self.assertEqual(created.status_code, 200)
        self.identity = 3
        self.assertEqual(self.client.delete("/api/clubs/applications/9").status_code, 404)
        self.identity = 1
        self.assertEqual(self.client.delete("/api/clubs/applications/9").status_code, 204)
        self.assertEqual(self.client.get("/api/clubs/my-clubs").json(), [])

    def test_public_club_details_never_expose_archived_clubs(self):
        # List and detail routes must agree about publication state.
        public_list = self.client.get("/api/clubs")
        self.assertEqual(public_list.status_code, 200, public_list.text)
        self.assertEqual([club["id"] for club in public_list.json()], [9])
        self.assertEqual(self.client.get("/api/clubs/9").status_code, 200)
        self.assertEqual(self.client.get("/api/clubs/slug/science").status_code, 200)
        self.assertEqual(self.client.get("/api/clubs/10").status_code, 404)
        self.assertEqual(self.client.get("/api/clubs/slug/inactive").status_code, 404)
        self.assertEqual(self.client.get("/api/clubs/999").status_code, 404)
        self.assertEqual(self.client.get("/api/clubs/slug/unknown").status_code, 404)

        # This endpoint does not authenticate the visitor, and the archived
        # resource must remain hidden even when the requester is an admin.
        self.identity = 2
        self.assertEqual(self.client.get("/api/clubs/10").status_code, 404)
        self.assertEqual(self.client.get("/api/clubs/slug/inactive").status_code, 404)
        private_list = self.client.get("/api/admin/clubs?include_inactive=true")
        self.assertEqual(private_list.status_code, 200, private_list.text)
        self.assertEqual({club["id"] for club in private_list.json()}, {9, 10})

    def test_inactive_unknown_invalid_contact_and_guest_denied(self):
        self.assertEqual(self.client.post("/api/clubs/join", json={"club_id": 10}).status_code, 400)
        self.assertEqual(self.client.post("/api/clubs/join", json={"club_id": 999}).status_code, 404)
        self.assertEqual(self.client.post("/api/clubs/join", json={
            "club_id": 9, "contact": "not-a-contact"
        }).status_code, 422)
        app.dependency_overrides.pop(get_current_user)
        self.assertIn(self.client.post("/api/clubs/join", json={"club_id": 9}).status_code, (401, 403))


if __name__ == "__main__":
    unittest.main()
