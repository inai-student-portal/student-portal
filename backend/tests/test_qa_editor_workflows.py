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
