"""FR-11: public search privacy and Unicode checks (disposable SQLite only)."""
import unittest
from datetime import datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import src.models  # noqa: F401
from src.config.database import Base, get_db
from src.main import app
from src.models.event import Event
from src.models.news import News
from src.models.page import Page


class PublicSearchTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)

        def override_db():
            with self.Session() as db:
                yield db

        app.dependency_overrides[get_db] = override_db
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def add(self, *objects):
        with self.Session.begin() as db:
            db.add_all(objects)

    def get(self, q, **params):
        return self.client.get("/api/search", params={"q": q, **params})

    def test_kyrgyz_casefold_and_public_detail_links(self):
        self.add(
            News(title="КЫРГЫЗ студенттеринин жаңылыктары",
                 slug="kyrgyz-news", excerpt="Салам студенттер",
                 content="News", status="published"),
            Event(title="Открытая лекция", slug="lecture",
                  content="Встреча КЫРГЫЗ студентов", status="published"),
            Page(title="История университета", slug="история-университета",
                 content_blocks=[{"type": "text", "content": "КЫРГЫЗ тили боюнча"}],
                 is_published=True),
        )
        response = self.get("кыргыз")
        self.assertEqual(response.status_code, 200, response.text)
        hits = response.json()
        self.assertEqual({x["kind"] for x in hits}, {"news", "event", "page"})
        self.assertTrue(any(x["link"].startswith("/news/") for x in hits))
        self.assertTrue(any(x["link"].startswith("/events/") for x in hits))
        self.assertTrue(any(x["link"] == "/pages/история-университета" for x in hits))
        for hit in hits:
            self.assertEqual(set(hit), {"kind", "id", "title", "description", "link", "date"})

    def test_unpublished_archived_inactive_and_scheduled_never_appear(self):
        future = datetime.utcnow() + timedelta(days=20)
        self.add(
            News(title="secret-future", slug="future", content="SECRET42",
                 status="published", publish_date=future),
            News(title="secret-draft", slug="draft", content="SECRET42", status="draft"),
            News(title="secret-archived", slug="archive", content="SECRET42", status="archived"),
            News(title="secret-inactive", slug="inactive", content="SECRET42",
                 status="published", is_active=False),
            Event(title="secret-event-draft", slug="event-draft",
                  content="SECRET42", status="draft"),
            Event(title="secret-event-archived", slug="event-archived",
                  content="SECRET42", status="archived"),
            Event(title="secret-event-inactive", slug="event-inactive",
                  content="SECRET42", status="published", is_active=False),
            Page(title="secret-page-draft", slug="page-draft",
                 content="SECRET42", is_published=False),
            Page(title="secret-page-archived", slug="page-archived",
                 content="SECRET42", is_published=True, is_active=False),
            News(title="Public legacy", slug="legacy", content="SECRET42",
                 status="published", publish_date=None),
        )
        response = self.get("SECRET42")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual([x["title"] for x in response.json()], ["Public legacy"])

    def test_event_date_does_not_control_public_visibility(self):
        self.add(Event(title="PAST_PUBLIC_EVENT", slug="past-event",
                       content="Past", event_date=datetime(2020, 1, 2).date(),
                       status="published"))
        hits = self.get("PAST_PUBLIC_EVENT").json()
        self.assertEqual([x["kind"] for x in hits], ["event"])
        self.assertEqual(hits[0]["date"], "2020-01-02")

    def test_literal_percent_underscore_and_input_limits(self):
        self.add(News(title="Under_score", slug="under", content="100% available",
                      status="published"))
        self.assertEqual(len(self.get("%").json()), 1)
        self.assertEqual(len(self.get("_").json()), 1)
        self.assertEqual(self.get("not-in-content%").json(), [])
        self.assertEqual(self.get("   ").json(), [])
        self.assertEqual(self.get("x" * 121).status_code, 422)
        self.assertEqual(self.get("x", limit=0).status_code, 422)
        self.assertEqual(self.get("x", limit=51).status_code, 422)

    def test_html_preview_is_plain_text_and_results_limited(self):
        self.add(
            News(title="Sample headline 1", slug="sample-one",
                 content="<p>Sample <b>story</b></p>", status="published"),
            News(title="Sample headline 2", slug="sample-two",
                 content="Sample story", status="published"),
        )
        response = self.get("sample", limit=1)
        self.assertEqual(response.status_code, 200, response.text)
        hits = response.json()
        self.assertEqual(len(hits), 1)
        self.assertNotIn("<", hits[0]["description"])
        self.assertEqual(self.get("not-found").json(), [])


if __name__ == "__main__":
    unittest.main()
