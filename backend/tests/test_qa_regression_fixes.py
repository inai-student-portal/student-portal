"""Regression checks for publication, club invariants, and private media.

All fixtures use disposable in-memory SQLite / temporary files, never real data.
PostgreSQL-specific races are additionally covered by the partial unique index.
"""
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
import tempfile
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from unittest.mock import patch
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.models.club import Club
from src.models.club_membership import ClubMembership
from src.models.document import Document
from src.models.event import Event
from src.routers import documents as documents_router
from src.routers.events import past_events, upcoming_events
from src.utils.dependencies import get_current_user


class QaRegressionFixes(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(id=1, email="qa-admin@example.invalid", hashed_password="test",
                     full_name="QA Admin", role="admin", is_active=True),
                User(id=2, email="qa-student@example.invalid", hashed_password="test",
                     full_name="QA Student", role="student", is_active=True),
                Club(id=50, name="Robotics", slug="robotics", is_active=True),
            ])

        self.identity = 1

        def override_db():
            with self.Session() as db:
                yield db

        def override_current_user():
            with self.Session() as db:
                return db.get(User, self.identity)

        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = override_current_user
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def test_news_timestamps_accept_offsets_and_persist_utc(self):
        article = self.client.post("/api/admin/news", json={
            "title": "Time zone test", "content": "Content", "status": "published",
            "publish_date": "2027-03-01T10:45:00+06:00",
        })
        self.assertEqual(article.status_code, 201, article.text)
        self.assertEqual(article.json()["publish_date"], "2027-03-01T04:45:00")
        saved = self.client.put(f"/api/admin/news/{article.json()['id']}", json={
            "publish_date": "2027-03-01T04:45:00Z",
        })
        self.assertEqual(saved.status_code, 200, saved.text)
        self.assertEqual(saved.json()["publish_date"], "2027-03-01T04:45:00")

    def test_published_event_requires_date_but_draft_can_omit_it(self):
        invalid = self.client.post("/api/admin/events", json={
            "title": "No date", "content": "Description", "status": "published",
        })
        self.assertEqual(invalid.status_code, 422, invalid.text)
        draft = self.client.post("/api/admin/events", json={
            "title": "Draft date", "content": "Description", "status": "draft",
        })
        self.assertEqual(draft.status_code, 201, draft.text)
        endpoint = f"/api/admin/events/{draft.json()['id']}"
        self.assertEqual(
            self.client.put(endpoint, json={"status": "published"}).status_code, 422
        )
        published = self.client.put(endpoint, json={
            "event_date": "2027-06-01", "event_time": "9:05", "status": "published",
        })
        self.assertEqual(published.status_code, 200, published.text)
        self.assertEqual(published.json()["event_time"], "09:05")
        self.assertEqual(self.client.put(endpoint, json={
            "event_time": "25:99"
        }).status_code, 422)

    def test_started_events_remain_in_today_group_without_end_time(self):
        today = date(2026, 11, 17)
        local_now = datetime(2026, 11, 17, 15, 30, tzinfo=timezone(timedelta(hours=6)))
        with self.Session.begin() as db:
            db.add_all([
                Event(title="Earlier", slug="earlier", content="A", status="published",
                      event_date=today, event_time="14:00"),
                Event(title="Later", slug="later", content="B", status="published",
                      event_date=today, event_time="16:00"),
                Event(title="Unscheduled", slug="unscheduled", content="C",
                      status="published", event_date=today, event_time=None),
            ])
        with self.Session() as db:
            upcoming = {x.slug for x in db.query(Event).filter(upcoming_events(local_now))}
            past = {x.slug for x in db.query(Event).filter(past_events(local_now))}
        self.assertEqual(upcoming, {"earlier", "later", "unscheduled"})
        self.assertEqual(past, set())

    def test_open_club_membership_unique_but_historical_rows_retained(self):
        with self.Session.begin() as db:
            db.add(ClubMembership(user_id=2, club_id=50, status="pending"))
        with self.assertRaises(IntegrityError):
            with self.Session.begin() as db:
                db.add(ClubMembership(user_id=2, club_id=50, status="active"))
        with self.Session.begin() as db:
            row = db.query(ClubMembership).one()
            row.status = "left"
        with self.Session.begin() as db:
            db.add(ClubMembership(user_id=2, club_id=50, status="pending"))
        with self.Session() as db:
            self.assertEqual(db.query(ClubMembership).count(), 2)

    def test_archived_club_cannot_have_pending_application_approved(self):
        self.identity = 2
        created = self.client.post("/api/clubs/join", json={"club_id": 50})
        self.assertEqual(created.status_code, 200, created.text)
        self.identity = 1
        self.assertEqual(self.client.delete("/api/admin/clubs/50").status_code, 200)
        denied = self.client.post(
            f"/api/clubs/admin/applications/{created.json()['id']}/approve"
        )
        self.assertEqual(denied.status_code, 404, denied.text)
        self.identity = 2
        self.assertEqual(self.client.get("/api/clubs/my-clubs").json(), [])

    def test_shared_document_urls_are_deterministic_and_count_real_responses(self):
        with tempfile.TemporaryDirectory() as directory:
            old = documents_router.UPLOAD_DIR
            documents_router.UPLOAD_DIR = Path(directory)
            try:
                root = Path(directory) / "documents"
                root.mkdir()
                (root / "example.pdf").write_bytes(b"%PDF-1.4\n%%EOF\n")
                url = "/uploads/documents/example.pdf"
                with self.Session.begin() as db:
                    db.add_all([
                        Document(title="Draft", category="forms", file_path=url,
                                 file_name="draft.pdf", is_active=True, is_published=False),
                        Document(title="Published", category="forms", file_path=url,
                                 file_name="public.pdf", is_active=True, is_published=True),
                        Document(title="Other published", category="forms", file_path=url,
                                 file_name="other.pdf", is_active=True, is_published=True),
                    ])
                for _ in range(2):
                    response = self.client.get(url)
                    self.assertEqual(response.status_code, 200, response.text)
                with self.Session() as db:
                    rows = {row.title: row.download_count for row in db.query(Document)}
                    public_id = db.query(Document).filter(Document.title == "Published").one().id
                self.assertEqual(rows["Published"], 2)
                self.assertEqual(rows["Draft"], 0)
                self.assertEqual(rows["Other published"], 0)
                with self.Session() as db:
                    other_id = db.query(Document).filter(Document.title == "Other published").one().id
                response = self.client.get(f"/api/admin/documents/public/{other_id}/file")
                self.assertEqual(response.status_code, 200, response.text)
                self.assertIn("other.pdf", response.headers["content-disposition"])
                with self.Session() as db:
                    self.assertEqual(db.get(Document, other_id).download_count, 1)
                    self.assertEqual(db.get(Document, public_id).download_count, 2)
                # Expire objects after a failed commit; downloads must be
                # prepared from snapshots instead of touching expired ORM rows.
                with patch("sqlalchemy.orm.Session.commit", side_effect=SQLAlchemyError("stats unavailable")):
                    available = self.client.get(f"/api/admin/documents/public/{other_id}/file")
                    legacy = self.client.get(url)
                self.assertEqual(available.status_code, 200, available.text)
                self.assertEqual(legacy.status_code, 200, legacy.text)
                with self.Session() as db:
                    self.assertEqual(db.get(Document, other_id).download_count, 1)
                self.assertEqual(
                    self.client.post(f"/api/admin/documents/public/{public_id}/download").status_code,
                    200,
                )
                with self.Session.begin() as db:
                    self.assertEqual(db.get(Document, public_id).download_count, 2)
                    db.get(Document, other_id).is_active = False
                self.assertEqual(
                    self.client.get(f"/api/admin/documents/public/{other_id}/file").status_code,
                    404,
                )
            finally:
                documents_router.UPLOAD_DIR = old


if __name__ == "__main__":
    unittest.main()
