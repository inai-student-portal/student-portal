"""Run the isolated, repeatable, loopback-only Student Portal demonstration.

Unlike the E2E fixture, presentation accounts and changes survive an ordinary
Docker restart or rebuild. The demo volume MUST NOT be used for production.
"""
import base64
import json
import os
from pathlib import Path
import secrets
import shutil
import sys

from scripts.demo_public_content import UPLOAD_DIR, require_demo, seed_public_content

DEMO_ROOT = Path("/demo")
DATABASE_PATH = DEMO_ROOT / "portal.db"
KEY_FILE = DEMO_ROOT / ".demo-keys.json"
PDF_SOURCE = Path("/app/demo-workshop-brief.pdf")
PDF_NAME = "demo-workshop-brief.pdf"
DOCUMENT_TITLE = "ДЕМО — План воркшопа"
DEMO_ADMIN_EMAIL = "admin.demo@example.org"
DEMO_ADMIN_PASSWORD = "campus-lab-demo-2026"
DEMO_STUDENT_EMAIL = "student.demo@example.org"
DEMO_STUDENT_PASSWORD = "campus-student-demo-2026"
NOTICE = "Демонстрационный материал. Не является официальным материалом INAI."


def load_or_create_keys():
    """Keep JWT/MFA secrets stable across a restart; never print their values."""
    if KEY_FILE.is_symlink():
        raise SystemExit("Demo key file must not be a symlink")
    if KEY_FILE.exists():
        if not KEY_FILE.is_file():
            raise SystemExit("Demo key location is not a regular file")
        data = json.loads(KEY_FILE.read_text(encoding="utf-8"))
    else:
        if DATABASE_PATH.exists():
            raise SystemExit(
                "Demo database exists but signing keys are missing; refusing to "
                "start with new keys and invalidate existing accounts"
            )
        data = {
            "SECRET_KEY": secrets.token_urlsafe(48),
            "MFA_ENCRYPTION_KEY": base64.urlsafe_b64encode(
                secrets.token_bytes(32)
            ).decode("ascii"),
        }
        flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL
        descriptor = os.open(KEY_FILE, flags, 0o600)
        try:
            with os.fdopen(descriptor, "w", encoding="utf-8") as file:
                json.dump(data, file)
        except BaseException:
            KEY_FILE.unlink(missing_ok=True)
            raise
    if not all(isinstance(data.get(k), str) and len(data[k]) >= 32
               for k in ("SECRET_KEY", "MFA_ENCRYPTION_KEY")):
        raise SystemExit("Incomplete demo keys, refusing to start")
    os.environ.update(data)


def initialize_if_missing():
    """Seed only a new demo database; do not overwrite prior QA or edits."""
    if DATABASE_PATH.is_symlink():
        raise SystemExit("Demo database must not be a symlink")
    if DATABASE_PATH.exists():
        return False

    pdf = PDF_SOURCE.read_bytes()
    if not (pdf.startswith(b"%PDF-") and pdf.rstrip().endswith(b"%%EOF")):
        raise SystemExit("Bundled demo PDF is missing or damaged")

    from src.config.database import Base, SessionLocal, engine
    from src.models import Document, User
    from src.utils.auth import get_password_hash

    (UPLOAD_DIR / "documents").mkdir(parents=True, mode=0o700, exist_ok=True)
    pdf_path = UPLOAD_DIR / "documents" / PDF_NAME
    if not pdf_path.exists():
        shutil.copyfile(PDF_SOURCE, pdf_path)
        pdf_path.chmod(0o600)

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        db.add_all([
            User(
                email=DEMO_ADMIN_EMAIL, full_name="Администратор демо",
                role="admin", hashed_password=get_password_hash(DEMO_ADMIN_PASSWORD),
                is_active=True, must_change_password=False,
            ),
            User(
                email=DEMO_STUDENT_EMAIL, full_name="Демо Студент",
                role="student", hashed_password=get_password_hash(DEMO_STUDENT_PASSWORD),
                is_active=True, must_change_password=False,
                course="3 курс", group="AIN-2-24", direction="Программные технологии",
            ),
            Document(
                title=DOCUMENT_TITLE,
                description="Вымышленный план воркшопа Лаборатории кампусных проектов. " + NOTICE,
                file_path="/uploads/documents/" + PDF_NAME,
                file_name=PDF_NAME, file_size=len(pdf), file_type="application/pdf",
                category="forms", version="demo-1", is_active=True,
                is_published=False,
            ),
        ])
        seed_public_content(db)
        db.commit()
    engine.dispose()
    return True


def main():
    require_demo()
    load_or_create_keys()
    is_new = initialize_if_missing()
    if not (UPLOAD_DIR / "documents").is_dir():
        raise SystemExit("Demo media folder is missing; refusing to start with broken files")
    print(
        "Demo initialized with student/admin accounts." if is_new
        else "Existing demo restored with its student accounts, files and changes.",
        flush=True,
    )
    os.execv(sys.executable, [
        sys.executable, "-m", "uvicorn", "src.main:app",
        "--host", "0.0.0.0", "--port", "8000",
    ])


if __name__ == "__main__":
    main()
