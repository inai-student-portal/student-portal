"""Regression: archive filters the full public dataset, not a 50-row frontend sample."""
import unittest
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import src.models
from src.config.database import Base, get_db
from src.main import app
from src.models.event import Event
from src.models.news import News


class PublicCatalogTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False},
                                    poolclass=StaticPool)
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

    def test_upcoming_events_use_bishkek_date_and_keep_archive_intact(self):
        today = datetime.now(timezone(timedelta(hours=6))).date()
        with self.Session.begin() as db:
            for name, day, status, active in [
                ("yesterday", today - timedelta(days=1), "published", True),
                ("today", today, "published", True),
                ("tomorrow", today + timedelta(days=1), "published", True),
                ("undated", None, "published", True),
                ("draft", today, "draft", True),
                ("hidden", today, "published", False),
            ]:
                db.add(Event(title=name, slug=name, content="Example", category="Test",
                             event_date=day, status=status, is_active=active))
        url = "/api/admin/events/public/list"
        upcoming = self.client.get(url, params={"upcoming": True, "category": "Test"})
        self.assertEqual(upcoming.status_code, 200, upcoming.text)
        self.assertEqual([event["title"] for event in upcoming.json()], ["today", "tomorrow"])
        self.assertEqual({event["title"] for event in self.client.get(url).json()},
                         {"yesterday", "today", "tomorrow", "undated"})

        catalog = "/api/admin/events/public/catalog"
        past = self.client.get(catalog, params={"period": "past", "category": "Test"})
        self.assertEqual(past.status_code, 200, past.text)
        self.assertEqual([event["title"] for event in past.json()["items"]], ["yesterday"])
        future = self.client.get(catalog, params={"period": "upcoming", "skip": 1, "limit": 1})
        self.assertEqual(future.json()["total"], 2)
        self.assertEqual([event["title"] for event in future.json()["items"]], ["tomorrow"])
        self.assertEqual(self.client.get(catalog).json()["total"], 4)

    def test_news_catalog_includes_all_pages_but_never_drafts_or_scheduled(self):
        with self.Session.begin() as db:
            for i in range(62):
                db.add(News(title=f"Campus update {i:02}", slug=f"campus-{i}",
                            content="Published", excerpt="All students",
                            category="Updates", status="published"))
            db.add_all([
                News(title="Campus secret", slug="secret-draft", content="PRIVATE",
                     category="Private", status="draft"),
                News(title="Campus archive", slug="secret-archive", content="PRIVATE",
                     category="Private", status="archived"),
                News(title="Campus future", slug="secret-future", content="PRIVATE",
                     category="Private", status="published",
                     publish_date=datetime.utcnow() + timedelta(days=5)),
            ])
        first = self.client.get("/api/admin/news/public/catalog", params={"limit": 50})
        later = self.client.get("/api/admin/news/public/catalog",
                                params={"skip": 50, "limit": 50})
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(later.status_code, 200, later.text)
        self.assertEqual(first.json()["total"], 62)
        self.assertEqual(later.json()["total"], 62)
        self.assertEqual(len(first.json()["items"]), 50)
        self.assertEqual(len(later.json()["items"]), 12)
        self.assertEqual(first.json()["categories"], ["Updates"])
        ids = [x["id"] for x in first.json()["items"] + later.json()["items"]]
        self.assertEqual(len(set(ids)), 62)
        self.assertFalse(any("secret" in x["title"].lower() for x in first.json()["items"] + later.json()["items"]))
        self.assertNotIn("content", first.json()["items"][0])
        matches = self.client.get("/api/admin/news/public/catalog",
                                  params={"search": "Campus update 60", "category": "Updates"})
        self.assertEqual([x["title"] for x in matches.json()["items"]], ["Campus update 60"])
        self.assertEqual(matches.json()["total"], 1)

    def test_event_catalog_filters_whole_table_and_literal_wildcards(self):
        with self.Session.begin() as db:
            for i in range(65):
                db.add(Event(title=f"Lecture {i:02}", slug=f"lecture-{i}", content="Public",
                             excerpt="Open campus session", category="Lectures", status="published"))
            db.add_all([
                Event(title="Secret lecture", slug="event-secret", content="PRIVATE",
                      category="Private", status="draft"),
                Event(title="Hidden old", slug="event-hidden", content="PRIVATE",
                      category="Private", status="published", is_active=False),
                Event(title="Special_100%", slug="event-special", content="Public",
                      category="Lectures", status="published"),
            ])
        response = self.client.get("/api/admin/events/public/catalog",
                                   params={"skip": 60, "limit": 10})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["total"], 66)
        self.assertEqual(len(response.json()["items"]), 6)
        self.assertEqual(response.json()["categories"], ["Lectures"])
        matched = self.client.get("/api/admin/events/public/catalog",
                                  params={"search": "%", "category": "Lectures"})
        self.assertEqual(matched.json()["total"], 1)
        self.assertEqual(matched.json()["items"][0]["title"], "Special_100%")
        self.assertEqual(self.client.get("/api/admin/events/public/catalog",
                                         params={"search": "Secret"}).json()["items"], [])
        self.assertEqual(self.client.get("/api/admin/events/public/catalog",
                                         params={"limit": 51}).status_code, 422)


if __name__ == "__main__":
    unittest.main()
