"""Seed a disposable, isolated SQLite database for browser E2E only.

Never run against a real local or production database. Refuses to overwrite.
"""
import os
import re
from pathlib import Path

from src.config.database import Base, SessionLocal, engine
import src.models  # noqa: F401
from src.models.user import User
from src.models.club import Club
from src.utils.auth import get_password_hash

DATABASE_URL = os.getenv("DATABASE_URL", "")
# Only a UUID-named, test-only database inside the dedicated .e2e-runs
# folder can be seeded. Never accept the user's SQLite, any production
# database, an absolute path, symlink or an arbitrary caller-provided file.
match = re.fullmatch(
    r"sqlite:///\./\.e2e-runs/e2e-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.db",
    DATABASE_URL,
)
if os.getenv("E2E_TEST_MODE") != "1" or match is None:
    raise RuntimeError("Refusing to seed outside UUID-isolated E2E_TEST_MODE")

root = Path(".e2e-runs")
if root.is_symlink():
    raise RuntimeError("Refusing symlinked E2E storage")
root.mkdir(mode=0o700, exist_ok=True)
if not root.is_dir():
    raise RuntimeError("E2E storage must be a real directory")
db_file = root / f"e2e-{match.group(1)}.db"
if db_file.is_symlink() or db_file.exists():
    raise RuntimeError("Refusing to overwrite existing E2E test database")
uploads = os.getenv("UPLOAD_DIR", "")
if uploads != f".e2e-runs/uploads-{match.group(1)}":
    raise RuntimeError("E2E upload storage must be isolated within the same run")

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
        User(
            email="legacy-teacher.e2e@example.org",
            hashed_password=get_password_hash("legacy-teacher-e2e-password"),
            full_name="E2E Legacy Teacher", role="teacher", is_active=True,
        ),
        User(
            email="temporary-editor.e2e@example.org",
            hashed_password=get_password_hash("temporary-editor-e2e-password"),
            full_name="E2E Temporary Editor", role="news_editor", is_active=True,
            must_change_password=True,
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
