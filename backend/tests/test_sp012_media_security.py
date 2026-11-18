"""SP-012: file validation, publication checks and deletion path confinement."""
import base64
import io
import os
from pathlib import Path
import tempfile
import unittest
import zipfile
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.config.database import Base, get_db
from src.main import app
from src.models.user import User
from src.models.document import Document
from src.routers import upload as upload_router
from src.routers import documents as documents_router
from src.utils.auth import create_access_token

PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGOskDNiYGBgYmBgYGBgAAAJ0ADMTiF1mAAAAABJRU5ErkJggg=="
)
PDF = b"%PDF-1.4\n1 0 obj <</Type /Catalog>> endobj\n%%EOF\n"


class SecureMediaTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.store = Path(self.temp.name) / "uploads"
        self.store.mkdir()
        self.old_upload_dir = upload_router.UPLOAD_DIR
        self.old_document_dir = documents_router.UPLOAD_DIR
        upload_router.UPLOAD_DIR = self.store
        documents_router.UPLOAD_DIR = self.store

        def restore_media():
            upload_router.UPLOAD_DIR = self.old_upload_dir
            documents_router.UPLOAD_DIR = self.old_document_dir
        self.addCleanup(restore_media)

        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        with self.Session.begin() as db:
            db.add_all([
                User(id=1, email="admin.media@example.org", full_name="Media Admin",
                     hashed_password="test-only", role="admin", is_active=True, auth_version=0),
                User(id=2, email="student.media@example.org", full_name="Student",
                     hashed_password="test-only", role="student", is_active=True, auth_version=0),
                User(id=3, email="superadmin.media@example.org", full_name="Super Admin",
                     hashed_password="test-only", role="superadmin", is_active=True, auth_version=0),
                User(id=4, email="news-editor.media@example.org", full_name="News Editor",
                     hashed_password="test-only", role="news_editor", is_active=True, auth_version=0),
                User(id=5, email="events-editor.media@example.org", full_name="Events Editor",
                     hashed_password="test-only", role="events_editor", is_active=True, auth_version=0),
            ])

        def override_db():
            with self.Session() as db:
                yield db
        app.dependency_overrides[get_db] = override_db
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)
        self.addCleanup(self.engine.dispose)

    def _header(self, who):
        email = {
            "admin": "admin.media@example.org",
            "student": "student.media@example.org",
            "superadmin": "superadmin.media@example.org",
            "news_editor": "news-editor.media@example.org",
            "events_editor": "events-editor.media@example.org",
        }[who]
        token = create_access_token({"sub": email, "ver": 0})
        return {"Authorization": "Bearer " + token}

    def _upload(self, route, filename, data, who="admin", media_type="image/png"):
        return self.client.post(
            "/api/admin/upload/" + route,
            headers=self._header(who),
            files={"file": (filename, io.BytesIO(data), media_type)},
        )

    def test_forged_truncated_and_oversized_images_rejected(self):
        forged = self._upload("news", "spoof.png", b"not really a PNG")
        self.assertEqual(forged.status_code, 400, forged.text)
        fake_jpg = self._upload("news", "wrong.jpg", PNG, media_type="image/jpeg")
        self.assertEqual(fake_jpg.status_code, 400, fake_jpg.text)
        too_large = self._upload("news", "giant.png", PNG + b"A" * (5 * 1024 * 1024))
        self.assertEqual(too_large.status_code, 413, too_large.text)
        self.assertEqual(list(self.store.rglob("*.*")), [])

    def test_partner_logo_bad_png_checksum_is_rejected_without_writing_a_file(self):
        corrupted = bytearray(PNG)
        chunk_size_offset = corrupted.index(b"IDAT") - 4
        length = int.from_bytes(corrupted[chunk_size_offset:chunk_size_offset + 4], "big")
        corrupted[chunk_size_offset + 8 + length] ^= 1  # Corrupt the first CRC byte.
        response = self._upload("partners", "damaged.png", bytes(corrupted))
        self.assertEqual(response.status_code, 400, response.text)
        self.assertEqual(list(self.store.rglob("*.*")), [])

    def test_valid_image_and_document_uploads_use_verified_media_types(self):
        image = self._upload("news", "example.png", PNG, media_type="image/png")
        self.assertEqual(image.status_code, 200, image.text)
        self.assertEqual(image.json()["content_type"], "image/png")
        self.assertEqual(
            (self.store / "news" / image.json()["filename"]).read_bytes(), PNG
        )
        document = self._upload("documents", "report.pdf", PDF,
                                media_type="application/octet-stream")
        self.assertEqual(document.status_code, 200, document.text)
        self.assertEqual(document.json()["content_type"], "application/pdf")
        self.assertEqual(
            (self.store / "documents" / document.json()["filename"]).read_bytes(), PDF
        )
        self.assertEqual(
            self._upload("documents", "bad.pdf", b"not a PDF",
                         media_type="application/pdf").status_code, 400
        )
        self.assertEqual(
            self._upload("documents", "unsafe.doc", b"fake-old-word").status_code, 400
        )
        self.assertEqual(
            self._upload("news", "example.png", PNG, who="student").status_code, 403
        )

    def test_zip_bomb_and_zip_traversal_rejected(self):
        large = io.BytesIO()
        with zipfile.ZipFile(large, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("huge.txt", b"123456789")
        with patch("src.utils.media_validation.MAX_UNCOMPRESSED_BYTES", 8):
            self.assertEqual(
                self._upload("documents", "huge.zip", large.getvalue()).status_code, 400
            )
        unsafe = io.BytesIO()
        with zipfile.ZipFile(unsafe, "w") as archive:
            archive.writestr("../evil.txt", b"data")
        self.assertEqual(
            self._upload("documents", "danger.zip", unsafe.getvalue()).status_code, 400
        )

    def test_private_document_cannot_be_read_without_admin_role(self):
        private = self._upload("documents", "private.pdf", PDF, media_type="application/pdf")
        self.assertEqual(private.status_code, 200, private.text)
        name = private.json()["filename"]
        url = f"/uploads/documents/{name}"
        with self.Session.begin() as db:
            db.add(Document(
                title="Private policy", category="forms", file_path=url,
                file_name="private.pdf", is_active=True, is_published=False
            ))
        self.assertEqual(self.client.get(url).status_code, 404)
        self.assertEqual(self.client.get(url, headers=self._header("student")).status_code, 404)
        allowed = self.client.get(url, headers=self._header("admin"))
        self.assertEqual(allowed.status_code, 200, allowed.text)
        self.assertEqual(allowed.content, PDF)
        privileged = self.client.get(url, headers=self._header("superadmin"))
        self.assertEqual(privileged.status_code, 200, privileged.text)
        self.assertEqual(privileged.content, PDF)
        self.assertEqual(allowed.headers["x-content-type-options"], "nosniff")
        self.assertEqual(self.client.get("/uploads/documents/not-in-db.pdf").status_code, 404)
        self.assertEqual(
            self.client.post("/api/admin/documents/public/1/download").status_code, 404
        )
        with self.Session.begin() as db:
            db.query(Document).filter(Document.file_path == url).update(
                {"is_published": True}
            )
        self.assertEqual(self.client.get(url).content, PDF)
        self.assertEqual(
            self.client.post("/api/admin/documents/public/1/download").status_code, 200
        )

    def test_deletion_is_confined_and_referenced_documents_are_protected(self):
        image = self._upload("news", "valid.png", PNG)
        filename = image.json()["filename"]
        outside = Path(self.temp.name) / "important.txt"
        outside.write_text("must survive")
        for bad in (str(outside), "uploads/news/../important.txt",
                    "/uploads/documents/../../important.txt",
                    "uploads/../important.txt", "news/" + filename):
            response = self.client.request(
                "DELETE", "/api/admin/upload/file",
                headers=self._header("admin"), json={"file_path": bad},
            )
            self.assertIn(response.status_code, (400, 404), (bad, response.text))
        self.assertEqual(outside.read_text(), "must survive")
        self.assertEqual(self.client.request(
            "DELETE", "/api/admin/upload/file", headers=self._header("admin"),
            json={"file_path": image.json()["url"]},
        ).status_code, 200)


    def test_referenced_public_media_cannot_be_deleted_until_unlinked(self):
        """An admin must not break published pages, events or archived content."""
        from src.models.news import News
        from src.models.page import Page
        from src.models.program import Program

        fixtures = [
            ("news", News(title="Media news", slug="media-news", content="Body",
                          cover_image=None, status="published"), "cover_image"),
            ("pages", Page(title="Media page", slug="media-page",
                           content_blocks=[]), "content_blocks"),
            ("programs", Program(title="Media program", slug="media-program",
                                 category="bachelor", description="Body"), "hero_image"),
        ]

        for category, record, field in fixtures:
            with self.subTest(category=category):
                uploaded = self._upload(category, "picture.png", PNG)
                self.assertEqual(uploaded.status_code, 200, uploaded.text)
                url = uploaded.json()["url"]
                if field == "content_blocks":
                    setattr(record, field, [{"type": "image", "nested": {"image_url": url}}])
                else:
                    setattr(record, field, url)

                with self.Session.begin() as db:
                    db.add(record)
                    db.flush()
                    record_id = record.id

                blocked = self.client.request(
                    "DELETE", "/api/admin/upload/file",
                    headers=self._header("admin"), json={"file_path": url},
                )
                self.assertEqual(blocked.status_code, 409, blocked.text)
                self.assertTrue((self.store / category / uploaded.json()["filename"]).is_file())

                with self.Session.begin() as db:
                    db_record = db.get(type(record), record_id)
                    setattr(db_record, field, [] if field == "content_blocks" else None)

                allowed = self.client.request(
                    "DELETE", "/api/admin/upload/file",
                    headers=self._header("admin"), json={"file_path": url},
                )
                self.assertEqual(allowed.status_code, 200, allowed.text)
                self.assertFalse((self.store / category / uploaded.json()["filename"]).exists())

    def test_cross_category_page_reference_blocks_deletion(self):
        """An image may be reused on a page even if uploaded under 'news'."""
        from src.models.page import Page

        uploaded = self._upload("news", "reused.png", PNG)
        self.assertEqual(uploaded.status_code, 200, uploaded.text)
        url = uploaded.json()["url"]

        with self.Session.begin() as db:
            page = Page(
                title="Uses uploaded news image", slug="media-cross-reference",
                content_blocks=[{"type": "image", "image_url": url}],
            )
            db.add(page)
            db.flush()
            page_id = page.id

        blocked = self.client.request(
            "DELETE", "/api/admin/upload/file", headers=self._header("admin"),
            json={"file_path": url},
        )
        self.assertEqual(blocked.status_code, 409, blocked.text)

        with self.Session.begin() as db:
            db.get(Page, page_id).content_blocks = []
        self.assertEqual(self.client.request(
            "DELETE", "/api/admin/upload/file", headers=self._header("admin"),
            json={"file_path": url},
        ).status_code, 200)


    def test_editors_only_upload_media_for_their_assigned_content_type(self):
        news = self._upload("news", "ok.png", PNG, who="news_editor")
        self.assertEqual(news.status_code, 200, news.text)
        self.assertEqual(
            self._upload("events", "no.png", PNG, who="news_editor").status_code, 403)
        self.assertEqual(
            self._upload("documents", "no.pdf", PDF, who="news_editor",
                         media_type="application/pdf").status_code, 403)
        self.assertEqual(
            self.client.get("/api/admin/settings",
                            headers=self._header("news_editor")).status_code, 403)
        self.assertEqual(
            self._upload("events", "ok.png", PNG, who="events_editor").status_code, 200)
        self.assertEqual(
            self._upload("news", "no.png", PNG, who="events_editor").status_code, 403)
        self.assertEqual(
            self.client.request("DELETE", "/api/admin/upload/file",
                                headers=self._header("events_editor"),
                                json={"file_path": news.json()["url"]}).status_code, 403)



if __name__ == "__main__":
    unittest.main()
