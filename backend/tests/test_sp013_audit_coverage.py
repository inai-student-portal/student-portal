"""SP-013 management audit coverage and editorial image permission boundaries."""
import base64
import io
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.config.database import Base, get_db
from src.main import app
from src.models.audit_log import AuditLog
from src.models.user import User
from src.utils.dependencies import get_current_user

PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGOskDNiYGBgYmBgYGBgAAAJ0ADMTiF1mAAAAABJRU5ErkJggg=="
)


class AuditCoverageTest(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as session:
            session.add_all([
                User(id=1, full_name="Manager", email="manager@example.org",
                     hashed_password="test", role="admin", is_active=True),
                User(id=2, full_name="News Writer", email="writer@example.org",
                     hashed_password="test", role="news_editor", is_active=True),
                User(id=3, full_name="Events Writer", email="events@example.org",
                     hashed_password="test", role="events_editor", is_active=True),
                User(id=4, full_name="Student", email="student@example.org",
                     hashed_password="test", role="student", is_active=True),
            ])
        self.user_id = 1

        def override_db():
            with self.Session() as session:
                yield session

        def override_user():
            with self.Session() as session:
                return session.get(User, self.user_id)

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = override_user
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def test_all_management_modules_write_restricted_audit_rows(self):
        resources = [
            ("pages", {"title": "Study page", "slug": "study-page"}),
            ("teachers", {"full_name": "Teacher Demo", "category": "teacher"}),
            ("programs", {"title": "Applied CS", "slug": "applied-cs",
                           "description": "Demo", "category": "bachelor"}),
            ("partners", {"title": "Partner Demo"}),
            ("documents", {"title": "Demo document", "file_path": "/uploads/documents/demo.pdf",
                            "file_name": "demo.pdf", "category": "forms"}),
            ("settings", {"key": "sensitive_external_config", "value": "SECRET_NOT_FOR_AUDIT"}),
        ]
        created = []
        for prefix, payload in resources:
            with self.subTest(prefix=prefix):
                reply = self.client.post("/api/admin/" + prefix, json=payload)
                self.assertEqual(reply.status_code, 201, reply.text)
                created.append((prefix, reply.json()["id"]))
        with self.Session() as db:
            logs = db.query(AuditLog).order_by(AuditLog.id).all()
            self.assertEqual(len(logs), len(resources))
            self.assertEqual({log.entity_type for log in logs},
                             {"page", "teacher", "program", "partner", "document", "setting"})
            self.assertNotIn("SECRET_NOT_FOR_AUDIT", str([
                (log.actor_label, log.action, log.entity_type, log.entity_id) for log in logs
            ]))

        for prefix, item_id in created:
            with self.subTest(deletion=prefix):
                response = self.client.delete(f"/api/admin/{prefix}/{item_id}")
                self.assertIn(response.status_code, (200, 204), response.text)

        with self.Session() as db:
            self.assertEqual(db.query(AuditLog).count(), 2 * len(resources))

    def test_scoped_image_upload_only_for_own_editor_category(self):
        def upload(category):
            return self.client.post("/api/admin/upload/" + category,
                files={"file": ("image.png", io.BytesIO(PNG), "image/png")})

        self.user_id = 2
        allowed_news = upload("news")
        self.assertEqual(allowed_news.status_code, 200, allowed_news.text)
        self.assertEqual(upload("events").status_code, 403)
        self.assertEqual(upload("documents").status_code, 403)
        self.user_id = 3
        self.assertEqual(upload("events").status_code, 200)
        self.assertEqual(upload("news").status_code, 403)
        self.user_id = 4
        self.assertEqual(upload("news").status_code, 403)


if __name__ == "__main__":
    unittest.main()
