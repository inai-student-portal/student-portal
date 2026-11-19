from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from src.config.database import Base, get_db
from src.main import app
from src.models.club import Club
from src.models.club_membership import ClubMembership
from src.models.news import News
from src.models.program import Program
from src.models.user import User
from src.utils.dependencies import get_current_user


@pytest.fixture
def portal():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine)
    identity = {"id": 1}
    with session.begin() as db:
        for ident, role, active in [
            (1, "superadmin", True), (2, "student", True), (3, "student", True),
            (4, "news_contributor", True), (5, "student", False), (6, "admin", True),
        ]:
            db.add(User(id=ident, email=f"user{ident}@example.org", full_name=f"User {ident}",
                        hashed_password="test", role=role, is_active=active, auth_version=0))
        db.add_all([Club(id=1, name="Первый клуб", slug="первый-клуб", is_active=True),
                    Club(id=2, name="Второй клуб", slug="第二", is_active=True)])
        db.add(Program(title="Программные технологии", slug="software", description="Programme",
                       category="bachelor", is_active=True))
        db.add_all([ClubMembership(id=1, club_id=1, user_id=3, status="pending"),
                    ClubMembership(id=2, club_id=2, user_id=3, status="pending")])
        db.add(News(id=1, title="Other article", slug="other", author_id=1,
                    content="<p>Other article</p>", status="published", is_active=True))
        db.add(News(id=2, title="Scheduled article", slug="scheduled", author_id=1,
                    publish_date=datetime.utcnow() + timedelta(days=30), content="Future",
                    status="published", is_active=True))

    def db_override():
        with session() as db:
            yield db

    def user_override():
        with session() as db:
            return db.get(User, identity["id"])

    app.dependency_overrides[get_db] = db_override
    app.dependency_overrides[get_current_user] = user_override
    try:
        with TestClient(app) as browser:
            yield browser, identity, session
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)
        engine.dispose()


def test_club_moderator_scope_and_student_decisions(portal):
    client, user, _ = portal
    assert client.put("/api/clubs/moderation/1/moderators/2").status_code == 204
    user["id"] = 2
    assert client.get("/api/clubs/moderation/scope").json() == [{"id": 1, "name": "Первый клуб"}]
    assert [i["id"] for i in client.get("/api/clubs/admin/applications").json()] == [1]
    assert client.post("/api/clubs/admin/applications/2/approve").status_code == 404
    assert client.get("/api/clubs/moderation/2/members").status_code == 403
    assert client.post("/api/clubs/admin/applications/1/approve").status_code == 200
    assert client.get("/api/clubs/moderation/1/members").json()[0]["student_name"] == "User 3"
    assert client.delete("/api/clubs/moderation/2/members/1").status_code == 403
    user["id"] = 3
    assert client.get("/api/clubs/my/decisions").json()[0]["status"] == "active"
    user["id"] = 2
    assert client.delete("/api/clubs/moderation/1/members/1").status_code == 204
    user["id"] = 3
    assert client.get("/api/clubs/my/decisions").json()[0]["status"] == "removed"


def test_contributor_scope_translation_and_related_publication(portal):
    client, user, _ = portal
    user["id"] = 4
    assert client.get("/api/admin/news").json() == []
    assert client.put("/api/admin/news/1", json={"title": "No"}).status_code == 404
    result = client.post("/api/admin/news", json={
        "title": "Новая статья", "content": "<p>Новость</p>", "status": "published",
        "translations": {"en": {"title": "New article", "content": "<h2>English</h2><em>text</em>"}},
        "related_ids": [2, 1, 1],
    })
    assert result.is_success, result.text
    item_id = result.json()["id"]
    row = client.get(f"/api/admin/news/public/{item_id}").json()
    assert row["translations"]["en"]["content"] == "<h2>English</h2><em>text</em>"
    related = client.get(f"/api/admin/news/public/{item_id}/related").json()
    assert [item["id"] for item in related] == [1]


def test_role_session_validation_audit_and_permanent_delete(portal):
    client, user, session = portal
    assert client.put("/api/admin/users/2", json={"full_name": "Updated", "role": "student"}).status_code == 200
    with session() as db:
        assert db.get(User, 2).auth_version == 0
    assert client.put("/api/admin/users/2", json={"role": "news_editor"}).status_code == 200
    with session() as db:
        assert db.get(User, 2).auth_version == 1
    assert client.put("/api/admin/users/3", json={"direction": "Unknown degree"}).status_code == 422
    assert client.put("/api/admin/users/3", json={"direction": "программные технологии"}).json()["direction"] == "Программные технологии"
    assert client.delete("/api/admin/users/3/permanent").status_code == 409
    user["id"] = 6
    assert client.delete("/api/admin/users/5/permanent").status_code == 403
    user["id"] = 1
    assert client.delete("/api/admin/users/5/permanent").status_code == 204
    with session() as db:
        assert db.get(User, 5) is None


def test_page_previews_do_not_publish(portal):
    client, user, _ = portal
    user["id"] = 3
    assert client.post("/api/admin/preview-html", json={"fragments": ["<h2>Draft</h2>"]}).status_code == 403
    user["id"] = 1
    response = client.post("/api/admin/preview-html", json={"fragments": ["<h2>Draft</h2>"]})
    assert response.json() == ["<h2>Draft</h2>"]
    result = client.post("/api/admin/pages", json={
        "title": "Nonpublic preview", "slug": "preview-test",
        "content_blocks": [{"type": "text", "format": "html", "content": "<h2>Draft</h2>"}],
    })
    assert result.is_success, result.text
    assert client.get("/api/admin/pages/slug/preview-test").status_code == 404


def test_admin_archives_can_be_restored_as_drafts(portal):
    client, _, _ = portal
    for kind, fields in (
        ("pages", {"content_blocks": [{"type": "text", "content": "Body"}], "is_published": True}),
        ("news", {"content": "Body", "status": "published"}),
        ("events", {"content": "Body", "status": "published", "event_date": "2099-01-02"}),
    ):
        path = "/api/admin/" + kind
        created = client.post(path, json={"title": "Restore " + kind, **fields})
        assert created.status_code == 201, created.text
        ident = created.json()["id"]
        assert client.delete(f"{path}/{ident}").is_success
        assert any(record["id"] == ident for record in client.get(path + "?archived_items=true").json())
        restored = client.post(f"{path}/{ident}/restore")
        assert restored.status_code == 200, restored.text
        if kind == "pages":
            assert restored.json()["is_published"] is False
        else:
            assert restored.json()["status"] == "draft"


def test_publication_validation_and_schedule(portal):
    client, _, _ = portal
    news = "/api/admin/news"
    assert client.post(news, json={"title": "  ", "slug": "spaces", "content": "  ", "status": "published"}).status_code == 422
    assert client.post(news, json={"title": "Empty HTML", "content": "<p>&nbsp;</p>", "status": "published"}).status_code == 422
    future = client.post(news, json={"title": "Coming later", "content": "Body", "status": "published",
                                     "publish_date": "2099-01-01T06:00:00Z"}).json()
    assert any(row["id"] == future["id"] for row in client.get(news + "?status=scheduled").json())
    assert all(row["id"] != future["id"] for row in client.get(news + "?status=published").json())
    assert client.get(f"{news}/public/{future['id']}").status_code == 404
    pages = "/api/admin/pages"
    assert client.post(pages, json={"title": "Invalid location", "show_in_menu": True}).status_code == 422
    assert client.post(pages, json={"title": "Invisible image", "is_published": True, "content_blocks": [
        {"type": "text", "content": "", "image_url": "/uploads/pages/example.png"}
    ]}).status_code == 422


def test_club_visibility_switch_and_archive_close_pending_without_rejection(portal):
    client, user, _ = portal
    assert client.put("/api/admin/clubs/1", json={"is_active": False}).is_success
    assert client.delete("/api/admin/clubs/2").is_success
    assert client.get("/api/clubs/admin/applications").json() == []
    for club in (1, 2):
        history = client.get(f"/api/clubs/admin/applications?history=true&club_id={club}").json()
        assert len(history) == 1 and history[0]["status"] == "club_closed"
    user["id"] = 3
    assert {row["status"] for row in client.get("/api/clubs/my/decisions").json()} == {"club_closed"}


def test_public_settings_are_resolved_under_their_canonical_category(portal):
    client, _, _ = portal
    result = client.post("/api/admin/settings", json={"key":"contact_phone","value":"+996 555 123 456","category":"general"})
    assert result.status_code == 201, result.text
    assert client.get("/api/admin/settings/public").json()["contacts"]["contact_phone"] == "+996 555 123 456"


def test_draft_images_are_private_until_a_published_record_links_them(portal, tmp_path, monkeypatch):
    from io import BytesIO
    from PIL import Image
    from src.routers import image_delivery, upload

    client, _, _ = portal
    monkeypatch.setattr(image_delivery, "UPLOAD_DIR", tmp_path)
    monkeypatch.setattr(upload, "UPLOAD_DIR", tmp_path)
    png = BytesIO()
    Image.new("RGB", (2, 2)).save(png, format="PNG")
    result = client.post("/api/admin/upload/news", files={"file": ("test.png", png.getvalue(), "image/png")})
    assert result.status_code == 200, result.text
    url = result.json()["url"]
    assert client.get(url).status_code == 404
    assert client.head(url).status_code == 404
    article = client.post("/api/admin/news", json={"title": "Image release", "content": "Body", "cover_image": url}).json()
    assert client.get(url).status_code == 404
    assert client.put(f"/api/admin/news/{article['id']}", json={"status": "published"}).is_success
    assert client.get(url).status_code == 200
    assert client.put(f"/api/admin/news/{article['id']}", json={"status": "archived"}).is_success
    assert client.get(url).status_code == 404
