"""Seed a disposable, isolated SQLite database for browser E2E only.

Never run against a real local or production database. Refuses to overwrite.
"""
import os
from pathlib import Path

from src.config.database import Base, SessionLocal, engine
import src.models  # noqa: F401
from src.models.user import User
from src.models.club import Club
from src.utils.auth import get_password_hash

DATABASE_URL = os.getenv("DATABASE_URL", "")
if DATABASE_URL != "sqlite:///./e2e_test.db" or os.getenv("E2E_TEST_MODE") != "1":
    raise RuntimeError("Refusing to seed a database outside isolated E2E_TEST_MODE")
if Path("e2e_test.db").exists():
    raise RuntimeError("Refusing to overwrite existing e2e_test.db")

Base.metadata.create_all(bind=engine)
with SessionLocal() as db:
    db.add_all([
        User(
            email="student.e2e@example.org",
            hashed_password=get_password_hash("student-e2e-2026-password"),
            full_name="E2E Student",
            role="student", is_active=True,
        ),
        User(
            email="admin.e2e@example.org",
            hashed_password=get_password_hash("admin-e2e-2026-password"),
            full_name="E2E Administrator",
            role="admin", is_active=True,
        ),
        User(
            email="mfa-admin.e2e@example.org",
            hashed_password=get_password_hash("mfa-admin-e2e-2026-password"),
            full_name="E2E MFA Administrator", role="admin", is_active=True,
        ),
        User(
            email="news-editor.e2e@example.org",
            hashed_password=get_password_hash("news-editor-e2e-2026-password"),
            full_name="E2E News Editor", role="news_editor", is_active=True,
        ),
        User(
            email="events-editor.e2e@example.org",
            hashed_password=get_password_hash("events-editor-e2e-2026-password"),
            full_name="E2E Events Editor", role="events_editor", is_active=True,
        ),
        User(
            email="resume-moderator.e2e@example.org",
            hashed_password=get_password_hash("resume-moderator-e2e-2026-password"),
            full_name="E2E Resume Moderator", role="resume_moderator", is_active=True,
        ),
        Club(
            name="E2E Science Club",
            slug="e2e-science",
            description="Disposable integration testing club",
            category="academic",
            is_active=True,
        ),
    ])
    db.commit()
print("Created isolated E2E accounts and one test club")
