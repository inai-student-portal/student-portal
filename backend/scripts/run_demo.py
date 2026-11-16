"""Run the local demo with a fresh, container-only SQLite DB and uploads."""

import base64
import os
from pathlib import Path
import secrets
import shutil
import sys


from scripts.demo_public_content import UPLOAD_DIR, require_demo, seed_public_content

PDF_SOURCE = Path("/app/demo-workshop-brief.pdf")
PDF_NAME = "demo-workshop-brief.pdf"
DOCUMENT_TITLE = "ДЕМО — План воркшопа"
DEMO_EMAIL = "admin.demo@example.org"
DEMO_PASSWORD = "campus-lab-demo-2026"
NOTICE = "Демонстрационный материал. Не является официальным материалом INAI."


def main():
    require_demo()
    if os.path.lexists("/demo/portal.db") or os.path.lexists(UPLOAD_DIR):
        raise SystemExit("Demo storage already exists. Recreate the demo backend to start fresh.")
    pdf = PDF_SOURCE.read_bytes()
    if not (pdf.startswith(b"%PDF-") and pdf.rstrip().endswith(b"%%EOF")):
        raise SystemExit("The bundled demo PDF is missing or damaged.")

    # Generate new keys on every demo run. These are not checked into the repo.
    os.environ["SECRET_KEY"] = secrets.token_urlsafe(48)
    os.environ["MFA_ENCRYPTION_KEY"] = base64.urlsafe_b64encode(secrets.token_bytes(32)).decode()

    from src.config.database import Base, SessionLocal, engine
    from src.models import Document, User
    from src.utils.auth import get_password_hash

    (UPLOAD_DIR / "documents").mkdir(parents=True, mode=0o700)
    pdf_path = UPLOAD_DIR / "documents" / PDF_NAME
    shutil.copyfile(PDF_SOURCE, pdf_path)
    pdf_path.chmod(0o600)

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        db.add_all([
            User(
                email=DEMO_EMAIL, full_name="Администратор демо", role="admin",
                hashed_password=get_password_hash(DEMO_PASSWORD), is_active=True,
            ),
            Document(
                title=DOCUMENT_TITLE,
                description="Вымышленный план воркшопа Лаборатории кампусных проектов. " + NOTICE,
                file_path="/uploads/documents/" + PDF_NAME,
                file_name=PDF_NAME, file_size=len(pdf), file_type="application/pdf",
                category="forms", version="demo-1", is_active=True, is_published=False,
            ),
        ])
        seed_public_content(db)
        db.commit()
    engine.dispose()
    print("INAI public snapshot seeded. The workshop PDF starts as a draft.", flush=True)
    os.execv(sys.executable, [sys.executable, "-m", "uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"])


if __name__ == "__main__":
    main()
