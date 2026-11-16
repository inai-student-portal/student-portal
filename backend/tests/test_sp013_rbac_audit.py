"""SP-013: deny escalation, scope editor/moderator operations, and audit writes."""
import unittest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.config.database import Base, get_db
import src.models
from src.main import app
from src.models.audit_log import AuditLog
from src.models.news import News
from src.models.user import User
from src.utils.dependencies import get_current_user
from src.utils.permissions import has_permission, ROLE_PERMISSIONS


class RoleAuditApiTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(id=1, email="student13@example.org", hashed_password="test",
                     full_name="Student", role="student", is_active=True),
                User(id=2, email="admin13@example.org", hashed_password="test",
                     full_name="Admin", role="admin", is_active=True),
                User(id=3, email="news13@example.org", hashed_password="test",
                     full_name="News Editor", role="news_editor", is_active=True),
                User(id=4, email="events13@example.org", hashed_password="test",
                     full_name="Event Editor", role="events_editor", is_active=True),
                User(id=5, email="resume13@example.org", hashed_password="test",
                     full_name="Resume Moderator", role="resume_moderator", is_active=True),
                User(id=6, email="super13@example.org", hashed_password="test",
                     full_name="Super Admin", role="superadmin", is_active=True),
            ])
        self.identity = 1

        def override_db():
            with self.Session() as db:
                yield db

        def override_identity():
            with self.Session() as db:
                return db.get(User, self.identity)

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = override_identity
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def _activity_count(self):
        with self.Session() as db:
            return db.query(AuditLog).count()

    def test_teacher_account_role_cannot_be_assigned_but_legacy_accounts_can_be_edited(self):
        with self.Session.begin() as db:
            db.add(User(id=7, email="teacher13@example.org", hashed_password="test",
                        full_name="Legacy teacher", role="teacher", is_active=True))
        self.identity = 6
        created = self.client.post("/api/admin/users", json={
            "email": "new-teacher13@example.org", "password": "test-only-password",
            "full_name": "New teacher", "role": "teacher",
        })
        self.assertEqual(created.status_code, 422, created.text)
        self.assertEqual(self.client.put("/api/admin/users/1", json={"role": "teacher"}).status_code, 422)
        kept = self.client.put("/api/admin/users/7", json={"role": "teacher", "full_name": "Updated legacy record"})
        self.assertEqual(kept.status_code, 200, kept.text)
        self.assertEqual(kept.json()["role"], "teacher")
        self.identity = 7
        self.assertEqual(self.client.get("/api/students/profile").status_code, 403)
        self.assertEqual(self.client.put("/api/students/profile", json={"full_name": "No"}).status_code, 403)

    def test_permissions_matrix_unknown_roles_fail_closed(self):
        self.assertFalse(has_permission("student", "news:manage"))
        self.assertFalse(has_permission("teacher", "users:manage"))
        self.assertFalse(has_permission("made-up-role", "users:manage"))
        self.assertTrue(has_permission("news_editor", "news:manage"))
        self.assertFalse(has_permission("news_editor", "events:manage"))
        self.assertFalse(has_permission("resume_moderator", "news:manage"))
        self.assertTrue(has_permission("superadmin", "users:privileged"))
        self.assertFalse(has_permission("admin", "users:privileged"))

    def test_news_editor_writes_but_cannot_edit_events_or_review_resumes(self):
        payload = {"title": "University news", "slug": "university-news",
                   "content": "Only test data", "status": "draft"}
        self.assertEqual(self.client.post("/api/admin/news", json=payload).status_code, 403)
        self.assertEqual(self._activity_count(), 0)
        self.identity = 3
        response = self.client.post("/api/admin/news", json=payload)
        self.assertEqual(response.status_code, 201, response.text)
        news_id = response.json()["id"]
        self.assertEqual(self.client.post("/api/admin/events", json=payload).status_code, 403)
        self.assertEqual(self.client.get("/api/admin/dashboard/stats").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/resumes").status_code, 403)
        self.assertEqual(self._activity_count(), 1)
        self.assertEqual(self.client.put(f"/api/admin/news/{news_id}",
                                         json={"title": "Updated"}).status_code, 200)
        self.assertEqual(self.client.delete(f"/api/admin/news/{news_id}").status_code, 200)
        self.assertEqual(self._activity_count(), 3)

        self.identity = 2
        activity = self.client.get("/api/admin/dashboard/activity?limit=3")
        self.assertEqual(activity.status_code, 200, activity.text)
        self.assertEqual(len(activity.json()), 3)
        self.assertEqual(activity.json()[0]["action"], "archived")
        self.assertEqual(activity.json()[0]["user"], "News Editor")
        self.assertEqual(self.client.get("/api/admin/dashboard/messages").json(), [])
        stats = self.client.get("/api/admin/dashboard/stats")
        self.assertEqual(stats.status_code, 200, stats.text)
        self.assertEqual(stats.json()["messages_count"], 0)
        self.assertEqual(stats.json()["views_change"], "—")

    def test_admin_cannot_provision_a_user_with_weak_password(self):
        self.identity = 2
        weak = self.client.post("/api/admin/users", json={
            "email": "weak@example.org", "password": "short",
            "full_name": "Weak account", "role": "student",
        })
        self.assertEqual(weak.status_code, 422, weak.text)
        self.assertEqual(self.client.post("/api/admin/users", json={
            "email": "unicode-too-long@example.org", "password": "ä" * 40,
            "full_name": "Unicode password", "role": "student",
        }).status_code, 422)
        self.assertEqual(self._activity_count(), 0)
        with self.Session() as db:
            self.assertIsNone(db.query(User).filter(User.email == "weak@example.org").first())

        strong = self.client.post("/api/admin/users", json={
            "email": "strong@example.org", "password": "unique-password-2026-strong",
            "full_name": "Strong account", "role": "student",
        })
        self.assertEqual(strong.status_code, 200, strong.text)
        self.assertEqual(self._activity_count(), 1)
        from src.utils.auth import verify_password
        with self.Session() as db:
            user = db.query(User).filter(User.email == "strong@example.org").one()
            self.assertNotEqual(user.hashed_password, "unique-password-2026-strong")
            self.assertTrue(verify_password("unique-password-2026-strong", user.hashed_password))
            self.assertTrue(user.must_change_password)

    def test_students_cannot_change_university_academic_records(self):
        self.identity = 1
        denied = self.client.put("/api/students/profile", json={
            "full_name": "Malicious Attempt", "group": "ADMIN-0-0", "course": "9",
            "direction": "Unauthorized edit",
        })
        self.assertEqual(denied.status_code, 422, denied.text)
        with self.Session() as db:
            user = db.get(User, 1)
            self.assertEqual(user.full_name, "Student")
            self.assertIsNone(user.group)
            self.assertIsNone(user.course)
            self.assertIsNone(user.direction)

        # The test identity override opens a distinct session from get_db.
        # Exercise the positive route with an attached user and shared session.
        from src.routers.profile import update_student_profile
        from src.schemas.profile import ProfileUpdateRequest
        with self.Session() as db:
            user = db.get(User, 1)
            saved = update_student_profile(
                profile_data=ProfileUpdateRequest(
                    full_name="Student Updated", short_name="Updated"),
                current_user=user, db=db,
            )
            self.assertEqual(saved.full_name, "Student Updated")
            self.assertEqual(saved.short_name, "Updated")
        with self.Session() as db:
            user = db.get(User, 1)
            self.assertEqual(user.full_name, "Student Updated")
            self.assertEqual(user.short_name, "Updated")
            self.assertIsNone(user.group)

    def test_admin_cannot_elevate_roles_or_modify_privileged_users(self):
        self.identity = 2
        role_grant = self.client.put("/api/admin/users/1", json={"role": "superadmin"})
        self.assertEqual(role_grant.status_code, 403, role_grant.text)
        role_create = self.client.post("/api/admin/users", json={
            "email": "newadmin@example.org", "password": "test-strong-password-123",
            "full_name": "New admin", "role": "admin",
        })
        self.assertEqual(role_create.status_code, 403, role_create.text)
        self.assertEqual(self.client.put("/api/admin/users/3",
                                         json={"is_active": False}).status_code, 403)
        self.assertEqual(self.client.put("/api/admin/users/2",
                                         json={"role": "student"}).status_code, 403)
        self.assertEqual(self.client.delete("/api/admin/users/2").status_code, 400)
        self.assertEqual(self._activity_count(), 0)

        normal = self.client.put("/api/admin/users/1", json={"full_name": "Changed Student"})
        self.assertEqual(normal.status_code, 200, normal.text)
        self.assertEqual(self._activity_count(), 1)
        self.identity = 6
        promoted = self.client.put("/api/admin/users/1", json={"role": "news_editor"})
        self.assertEqual(promoted.status_code, 200, promoted.text)
        with self.Session() as db:
            student = db.get(User, 1)
            self.assertEqual(student.role, "news_editor")
            self.assertGreater(student.auth_version, 0)
        self.assertEqual(self._activity_count(), 2)

    def test_moderator_cannot_manage_users_or_access_dashboard(self):
        self.identity = 5
        self.assertEqual(self.client.get("/api/admin/resumes").status_code, 200)
        self.assertEqual(self.client.get("/api/admin/users").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/dashboard/activity").status_code, 403)
        self.identity = 4
        response = self.client.post("/api/admin/events", json={
            "title": "University event", "slug": "university-event",
            "content": "Event fixture", "status": "draft",
        })
        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(self.client.post("/api/admin/news", json={
            "title": "Other", "slug": "other", "content": "No access",
        }).status_code, 403)
        self.assertEqual(self._activity_count(), 1)


if __name__ == "__main__":
    unittest.main()
