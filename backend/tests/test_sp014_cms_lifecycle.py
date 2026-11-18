"""SP-014: CMS persists blocks, honors publication visibility and archives records.

Tests use only disposable in-memory SQLite. No production content is accessed.
"""
import unittest
from datetime import datetime, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import src.models  # noqa: F401
from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.utils.dependencies import get_current_user


class CMSLifecycleTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(id=1, email="cms-admin@example.org", hashed_password="test",
                     full_name="CMS Admin", role="admin", is_active=True),
                User(id=2, email="cms-student@example.org", hashed_password="test",
                     full_name="CMS Student", role="student", is_active=True),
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

    def test_html_rich_text_is_sanitized_on_write_and_legacy_read(self):
        """No unsafe CMS markup may reach public dangerouslySetInnerHTML consumers."""
        payload = (
            '<p onclick="alert(1)">Hello <strong>INAI</strong> '
            '<a href="javascript:alert(2)">unsafe</a> '
            '<a href="https://inai.kg" onclick="alert(3)">safe link</a></p>'
            '<img src=x onerror=alert(4)>'
            '<script>alert(5)</script><svg onload=alert(6)></svg>'
        )
        for kind in ("news", "events"):
            endpoint = f"/api/admin/{kind}"
            created = self.client.post(endpoint, json={
                "title": f"Safe CMS {kind}", "slug": f"safe-cms-{kind}",
                "content": payload, "status": "published",
                **({"event_date": "2026-11-17"} if kind == "events" else {}),
            })
            self.assertEqual(created.status_code, 201, created.text)
            record_id = created.json()["id"]
            stored = created.json()["content"]
            self.assertIn("<strong>INAI</strong>", stored)
            self.assertIn('href="https://inai.kg"', stored)
            for forbidden in ("onclick", "onerror", "javascript:", "<script", "<svg", "alert("):
                self.assertNotIn(forbidden, stored)

            model_name = "News" if kind == "news" else "Event"
            from src.models.news import News
            from src.models.event import Event
            model = News if model_name == "News" else Event
            with self.Session.begin() as db:
                # Historical rows may predate input validation; responses must still be safe.
                db.get(model, record_id).content = payload
            public = self.client.get(f"{endpoint}/public/{record_id}")
            self.assertEqual(public.status_code, 200, public.text)
            safe = public.json()["content"]
            for forbidden in ("onclick", "onerror", "javascript:", "<script", "<svg", "alert("):
                self.assertNotIn(forbidden, safe)

        page = self.client.post("/api/admin/pages", json={
            "title": "Unsafe legacy page", "slug": "unsafe-legacy-page",
            "content": payload, "is_published": True,
        })
        self.assertEqual(page.status_code, 201, page.text)
        page_id = page.json()["id"]
        from src.models.page import Page
        with self.Session.begin() as db:
            db.get(Page, page_id).content = payload
        public = self.client.get("/api/admin/pages/slug/unsafe-legacy-page")
        self.assertEqual(public.status_code, 200, public.text)
        for forbidden in ("onclick", "onerror", "javascript:", "<script", "<svg", "alert("):
            self.assertNotIn(forbidden, public.json()["content"])

    def test_page_blocks_menu_visibility_and_archive(self):
        payload = {
            "title": "Dynamic page",
            "slug": "dynamic-page",
            "content": "Fallback content",
            "content_blocks": [
                {"type": "text", "content": "First block", "layout": "left"},
                {"type": "image", "image_url": "/uploads/pages/sample.png", "layout": "right"},
            ],
            "show_in_menu": True,
            "menu_location": "about",
            "menu_order": 12,
            "is_published": False,
        }
        created = self.client.post("/api/admin/pages", json=payload)
        self.assertEqual(created.status_code, 201, created.text)
        data = created.json()
        self.assertEqual(data["content_blocks"], payload["content_blocks"])
        self.assertEqual(data["menu_location"], "about")
        self.assertEqual(data["menu_order"], 12)
        self.assertTrue(data["show_in_menu"])
        page_id = data["id"]
        self.assertEqual(self.client.get("/api/admin/pages/slug/dynamic-page").status_code, 404)
        self.assertNotIn(page_id, [p["id"] for p in self.client.get("/api/admin/pages/menu/all").json()])

        self.assertEqual(self.client.put(f"/api/admin/pages/{page_id}", json={
            "is_published": True, "content_blocks": [{"type": "text", "content": "Updated block"}]
        }).status_code, 200)
        published = self.client.get("/api/admin/pages/slug/dynamic-page")
        self.assertEqual(published.status_code, 200, published.text)
        self.assertEqual(published.json()["content_blocks"][0]["content"], "Updated block")
        self.assertIn(page_id, [p["id"] for p in self.client.get("/api/admin/pages/menu/all").json()])

        self.identity = 2
        self.assertEqual(self.client.put(f"/api/admin/pages/{page_id}", json={"is_published": False}).status_code, 403)
        self.identity = 1
        self.assertEqual(self.client.delete(f"/api/admin/pages/{page_id}").status_code, 200)
        self.assertEqual(self.client.get("/api/admin/pages/slug/dynamic-page").status_code, 404)
        self.assertNotIn(page_id, [p["id"] for p in self.client.get("/api/admin/pages/menu/all").json()])

    def test_scheduled_news_never_leak_before_release(self):
        future = datetime.utcnow() + timedelta(days=2)
        payload = {
            "title": "Scheduled announcement",
            "slug": "scheduled-announcement",
            "content": "Not public yet",
            "status": "published",
            "publish_date": future.isoformat(),
        }
        created = self.client.post("/api/admin/news", json=payload)
        self.assertEqual(created.status_code, 201, created.text)
        news_id = created.json()["id"]

        self.assertEqual(self.client.get("/api/admin/news/slug/scheduled-announcement").status_code, 404)
        self.assertEqual(self.client.get(f"/api/admin/news/public/{news_id}").status_code, 404)
        self.assertNotIn(news_id, [n["id"] for n in self.client.get("/api/admin/news/public/list").json()])

        self.assertEqual(self.client.put(f"/api/admin/news/{news_id}", json={
            "publish_date": (datetime.utcnow() - timedelta(days=1)).isoformat()
        }).status_code, 200)
        self.assertEqual(self.client.get("/api/admin/news/slug/scheduled-announcement").status_code, 200)
        self.assertEqual(self.client.get(f"/api/admin/news/public/{news_id}").status_code, 200)
        self.assertIn(news_id, [n["id"] for n in self.client.get("/api/admin/news/public/list").json()])

        self.assertEqual(self.client.put(f"/api/admin/news/{news_id}", json={"status": "draft"}).status_code, 200)
        self.assertEqual(self.client.get(f"/api/admin/news/public/{news_id}").status_code, 404)
        self.assertEqual(self.client.put(f"/api/admin/news/{news_id}", json={"status": "archived"}).status_code, 200)
        self.assertEqual(self.client.get("/api/admin/news/slug/scheduled-announcement").status_code, 404)
        self.assertEqual(self.client.put(f"/api/admin/news/{news_id}", json={"status": "published"}).status_code, 200)
        self.assertEqual(self.client.delete(f"/api/admin/news/{news_id}").status_code, 200)
        self.assertEqual(self.client.get(f"/api/admin/news/public/{news_id}").status_code, 404)

    def test_event_drafts_and_archive_stay_private(self):
        created = self.client.post("/api/admin/events", json={
            "title": "Conference", "slug": "conference", "content": "Details", "status": "draft",
        })
        self.assertEqual(created.status_code, 201, created.text)
        event_id = created.json()["id"]
        self.assertEqual(self.client.get(f"/api/admin/events/public/{event_id}").status_code, 404)
        self.assertEqual(self.client.get("/api/admin/events/slug/conference").status_code, 404)
        self.assertEqual(
            self.client.put(f"/api/admin/events/{event_id}", json={"status": "published"}).status_code,
            422,
        )
        self.assertEqual(self.client.put(f"/api/admin/events/{event_id}", json={
            "status": "published", "event_date": "2027-04-01",
        }).status_code, 200)
        self.assertEqual(self.client.get(f"/api/admin/events/public/{event_id}").status_code, 200)
        self.assertEqual(self.client.get("/api/admin/events/slug/conference").status_code, 200)
        self.assertIn(event_id, [e["id"] for e in self.client.get("/api/admin/events/public/list").json()])
        self.assertEqual(self.client.delete(f"/api/admin/events/{event_id}").status_code, 200)
        self.assertEqual(self.client.get(f"/api/admin/events/public/{event_id}").status_code, 404)

    def test_program_and_document_only_published_active(self):
        program = self.client.post("/api/admin/programs", json={
            "title": "Applied Informatics", "slug": "applied-informatics",
            "description": "Degree", "category": "bachelor", "is_published": False,
        })
        self.assertEqual(program.status_code, 201, program.text)
        pid = program.json()["id"]
        self.assertNotIn(pid, [x["id"] for x in self.client.get("/api/admin/programs/public").json()])
        self.assertEqual(self.client.put(f"/api/admin/programs/{pid}", json={"is_published": True}).status_code, 200)
        self.assertEqual(self.client.get("/api/admin/programs/public/applied-informatics").status_code, 200)
        self.assertEqual(self.client.delete(f"/api/admin/programs/{pid}").status_code, 204)
        self.assertEqual(self.client.get("/api/admin/programs/public/applied-informatics").status_code, 404)

        document = self.client.post("/api/admin/documents", json={
            "title": "Course plan", "file_path": "/uploads/documents/course.pdf",
            "file_name": "course.pdf", "category": "syllabi", "is_published": False,
        })
        self.assertEqual(document.status_code, 201, document.text)
        doc_id = document.json()["id"]
        self.assertNotIn(doc_id, [x["id"] for x in self.client.get("/api/admin/documents/public").json()])
        self.assertEqual(self.client.put(f"/api/admin/documents/{doc_id}", json={"is_published": True}).status_code, 200)
        self.assertIn(doc_id, [x["id"] for x in self.client.get("/api/admin/documents/public").json()])
        self.assertEqual(self.client.delete(f"/api/admin/documents/{doc_id}").status_code, 204)
        self.assertEqual(self.client.get(f"/api/admin/documents/public/{doc_id}").status_code, 404)


    def test_unicode_slug_generation_conflicts_and_soft_delete_reservation(self):
        scenarios = [
            ("news", {"title": "Новости для студентов", "content": "Body"}, "новости-для-студентов"),
            ("events", {"title": "Открытая лекция", "content": "Details"}, "открытая-лекция"),
            ("pages", {"title": "Международные программы"}, "международные-программы"),
        ]
        for resource, payload, expected_slug in scenarios:
            with self.subTest(resource=resource):
                endpoint = f"/api/admin/{resource}"
                created = self.client.post(endpoint, json=payload)
                self.assertEqual(created.status_code, 201, created.text)
                original = created.json()
                self.assertEqual(original["slug"], expected_slug)

                duplicate = self.client.post(endpoint, json=payload)
                self.assertEqual(duplicate.status_code, 409, duplicate.text)

                other = dict(payload, title="Separate item", slug=f"separate-{resource}")
                second = self.client.post(endpoint, json=other)
                self.assertEqual(second.status_code, 201, second.text)
                other_id = second.json()["id"]

                conflict = self.client.put(
                    f"{endpoint}/{other_id}", json={"slug": expected_slug}
                )
                self.assertEqual(conflict.status_code, 409, conflict.text)
                unchanged = self.client.get(f"{endpoint}/{other_id}")
                self.assertEqual(unchanged.status_code, 200)
                self.assertEqual(unchanged.json()["slug"], f"separate-{resource}")

                self.assertEqual(
                    self.client.put(f"{endpoint}/{other_id}", json={"slug": None}).status_code,
                    422,
                )
                self.assertEqual(self.client.delete(f"{endpoint}/{original['id']}").status_code, 200)
                reserved = self.client.post(endpoint, json=payload)
                self.assertEqual(reserved.status_code, 409, reserved.text)

                empty_slug = self.client.post(
                    endpoint, json=dict(payload, title="!!!")
                )
                self.assertEqual(empty_slug.status_code, 422, empty_slug.text)


    def test_program_unicode_slug_and_conflicts(self):
        endpoint = "/api/admin/programs"
        payload = {
            "title": "Прикладная информатика",
            "description": "Bachelor program",
            "category": "bachelor",
            "is_published": True,
        }
        created = self.client.post(endpoint, json=payload)
        self.assertEqual(created.status_code, 201, created.text)
        original_id = created.json()["id"]
        slug = "прикладная-информатика"
        self.assertEqual(created.json()["slug"], slug)
        self.assertEqual(self.client.get(f"{endpoint}/public/{slug}").status_code, 200)
        self.assertEqual(self.client.post(endpoint, json=payload).status_code, 409)

        other = self.client.post(endpoint, json=dict(payload, slug="second-program"))
        self.assertEqual(other.status_code, 201, other.text)
        second_id = other.json()["id"]
        self.assertEqual(
            self.client.put(f"{endpoint}/{second_id}", json={"slug": slug}).status_code, 409
        )
        self.assertEqual(self.client.get(f"{endpoint}/{second_id}").json()["slug"], "second-program")
        self.assertEqual(
            self.client.put(f"{endpoint}/{second_id}", json={"slug": None}).status_code, 422
        )
        self.assertEqual(
            self.client.put(f"{endpoint}/{second_id}", json={"slug": "bad slug"}).status_code, 422
        )
        self.assertEqual(self.client.delete(f"{endpoint}/{original_id}").status_code, 204)
        self.assertEqual(self.client.get(f"{endpoint}/public/{slug}").status_code, 404)
        self.assertEqual(self.client.post(endpoint, json=payload).status_code, 409)
        self.assertEqual(
            self.client.post(endpoint, json=dict(payload, title="!!!")).status_code, 422
        )

    def test_teachers_and_partners_public_visibility_and_permissions(self):
        teacher = self.client.post("/api/admin/teachers", json={
            "full_name": "Преподаватель Тест", "category": "teacher", "order": 5,
        })
        self.assertEqual(teacher.status_code, 201, teacher.text)
        teacher_id = teacher.json()["id"]
        public_teachers = self.client.get("/api/admin/teachers/public?category=teacher")
        self.assertEqual(public_teachers.status_code, 200, public_teachers.text)
        self.assertIn(teacher_id, [x["id"] for x in public_teachers.json()])
        self.assertNotIn(teacher_id, [
            x["id"] for x in self.client.get("/api/admin/teachers/public?category=leadership").json()
        ])

        partner = self.client.post("/api/admin/partners", json={"title": "Example Partner", "order": 7})
        self.assertEqual(partner.status_code, 201, partner.text)
        partner_id = partner.json()["id"]
        self.assertIn(partner_id, [x["id"] for x in self.client.get("/api/admin/partners/public").json()])

        self.identity = 2
        for endpoint, item_id, update in [
            ("/api/admin/teachers", teacher_id, {"role": "Rector"}),
            ("/api/admin/partners", partner_id, {"title": "Changed Partner"}),
        ]:
            with self.subTest(endpoint=endpoint):
                self.assertEqual(self.client.get(f"{endpoint}/{item_id}").status_code, 403)
                self.assertEqual(self.client.put(f"{endpoint}/{item_id}", json=update).status_code, 403)
                self.assertEqual(self.client.delete(f"{endpoint}/{item_id}").status_code, 403)
                self.assertEqual(self.client.post(endpoint, json=update).status_code, 403)

        self.identity = 1
        self.assertEqual(self.client.put(
            f"/api/admin/teachers/{teacher_id}", json={"full_name": "Updated Teacher"}
        ).status_code, 200)
        self.assertEqual(self.client.put(
            f"/api/admin/partners/{partner_id}", json={"is_active": False}
        ).status_code, 200)
        self.assertNotIn(partner_id, [x["id"] for x in self.client.get("/api/admin/partners/public").json()])
        self.assertEqual(self.client.delete(f"/api/admin/teachers/{teacher_id}").status_code, 200)
        self.assertNotIn(teacher_id, [
            x["id"] for x in self.client.get("/api/admin/teachers/public").json()
        ])
        self.assertEqual(self.client.delete(f"/api/admin/partners/{partner_id}").status_code, 204)

    def test_archived_teacher_can_be_restored_only_by_admin(self):
        created = self.client.post("/api/admin/teachers", json={
            "full_name": "Archived Lecturer", "category": "teacher",
        })
        self.assertEqual(created.status_code, 201, created.text)
        teacher_id = created.json()["id"]
        self.assertEqual(self.client.delete(f"/api/admin/teachers/{teacher_id}").status_code, 200)

        default_list = self.client.get("/api/admin/teachers")
        self.assertEqual(default_list.status_code, 200)
        self.assertNotIn(teacher_id, [t["id"] for t in default_list.json()])
        archive = self.client.get("/api/admin/teachers?include_inactive=true")
        self.assertEqual(archive.status_code, 200)
        self.assertIn(teacher_id, [t["id"] for t in archive.json()])
        self.assertNotIn(teacher_id, [t["id"] for t in self.client.get("/api/admin/teachers/public").json()])

        self.identity = 2
        self.assertEqual(self.client.get("/api/admin/teachers?include_inactive=true").status_code, 403)
        self.assertEqual(self.client.post(f"/api/admin/teachers/{teacher_id}/restore").status_code, 403)
        self.identity = 1

        response = self.client.post(f"/api/admin/teachers/{teacher_id}/restore")
        self.assertEqual(response.status_code, 200, response.text)
        self.assertTrue(response.json()["is_active"])
        self.assertIn(teacher_id, [t["id"] for t in self.client.get("/api/admin/teachers/public").json()])

    def test_event_publication_independent_of_event_date(self):
        endpoint = "/api/admin/events"
        created = self.client.post(endpoint, json={
            "title": "Past conference", "slug": "past-conference",
            "content": "Program", "event_date": "2020-01-05", "status": "draft",
        })
        self.assertEqual(created.status_code, 201, created.text)
        event_id = created.json()["id"]
        self.assertEqual(self.client.get(f"{endpoint}/public/{event_id}").status_code, 404)
        self.assertEqual(self.client.put(
            f"{endpoint}/{event_id}", json={"status": "published"}
        ).status_code, 200)
        self.assertEqual(self.client.get(f"{endpoint}/public/{event_id}").status_code, 200)
        self.assertEqual(self.client.put(
            f"{endpoint}/{event_id}", json={"status": "archived"}
        ).status_code, 200)
        self.assertEqual(self.client.get(f"{endpoint}/public/{event_id}").status_code, 404)
        self.assertEqual(self.client.get(f"{endpoint}/slug/past-conference").status_code, 404)


if __name__ == "__main__":
    unittest.main()
