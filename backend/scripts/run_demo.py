"""Run the local demo with a fresh, container-only SQLite DB and uploads."""

import base64
from datetime import date, datetime, timedelta
import os
from pathlib import Path
import secrets
import shutil
import sys


DATABASE_URL = "sqlite:////demo/portal.db"
UPLOAD_DIR = Path("/demo/uploads")
PDF_SOURCE = Path("/app/demo-workshop-brief.pdf")
PDF_NAME = "demo-workshop-brief.pdf"
PROGRAM_SLUG = "demo-campus-projects-lab"
DOCUMENT_TITLE = "ДЕМО — План воркшопа"
DEMO_EMAIL = "admin.demo@example.org"
DEMO_PASSWORD = "campus-lab-demo-2026"
NOTICE = "Демонстрационный материал. Не является официальным материалом INAI."


def make_cover(category: str, background: str, accent: str, variant: int) -> str:
    """Simple fictional covers with no people, university logo or external assets."""
    from PIL import Image, ImageDraw

    folder = UPLOAD_DIR / category
    folder.mkdir()
    image = Image.new("RGB", (960, 540), background)
    draw = ImageDraw.Draw(image)
    for i in range(5):
        x = 360 + i * 108
        y = 45 + (i % 3) * 75 + variant * 32
        draw.rounded_rectangle((x, y, x + 186, y + 186), radius=24, outline=accent, width=3)
        draw.ellipse((x + 60, y + 60, x + 81, y + 81), fill=accent)
    draw.line([(105, 440), (240, 440), (360, 320), (520, 320), (660, 450), (810, 450)],
              fill=accent, width=6, joint="curve")
    for x, y in [(105, 440), (360, 320), (660, 450), (810, 450)]:
        draw.ellipse((x - 11, y - 11, x + 11, y + 11), fill=accent)
    filename = "demo-campus-lab.webp"
    image.save(folder / filename, quality=82)
    return "/uploads/" + category + "/" + filename


def main():
    if (
        os.getenv("PORTAL_DEMO") != "1"
        or os.getenv("DATABASE_URL") != DATABASE_URL
        or os.getenv("UPLOAD_DIR") != str(UPLOAD_DIR)
        or not os.path.ismount("/demo")
        or Path("/demo").is_symlink()
    ):
        raise SystemExit("Start the demo through docker-compose.demo.yml with its isolated /demo mount.")
    if os.path.lexists("/demo/portal.db") or os.path.lexists(UPLOAD_DIR):
        raise SystemExit("Demo storage already exists. Recreate the demo backend to start fresh.")
    pdf = PDF_SOURCE.read_bytes()
    if not (pdf.startswith(b"%PDF-") and pdf.rstrip().endswith(b"%%EOF")):
        raise SystemExit("The bundled demo PDF is missing or damaged.")

    # Generate new keys on every demo run. These are not checked into the repo.
    os.environ["SECRET_KEY"] = secrets.token_urlsafe(48)
    os.environ["MFA_ENCRYPTION_KEY"] = base64.urlsafe_b64encode(secrets.token_bytes(32)).decode()

    from src.config.database import Base, SessionLocal, engine
    from src.models import Document, Event, News, Program, User
    from src.utils.auth import get_password_hash

    (UPLOAD_DIR / "documents").mkdir(parents=True, mode=0o700)
    pdf_path = UPLOAD_DIR / "documents" / PDF_NAME
    shutil.copyfile(PDF_SOURCE, pdf_path)
    pdf_path.chmod(0o600)
    program_cover = make_cover("programs", "#101a41", "#26baaa", 0)
    news_cover = make_cover("news", "#123144", "#6fdbd0", 1)
    event_cover = make_cover("events", "#292449", "#f5c86f", 2)

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        db.add_all([
            User(
                email=DEMO_EMAIL, full_name="Администратор демо", role="admin",
                hashed_password=get_password_hash(DEMO_PASSWORD), is_active=True,
            ),
            Program(
                slug=PROGRAM_SLUG, title="ДЕМО — Лаборатория кампусных проектов",
                description="Вымышленная программа о прототипировании цифровых сервисов для кампуса. " + NOTICE,
                intro_text="На примере вымышленного кампуса команды собирают идеи и проектируют навигацию.",
                skills=["Командная работа", "Прототипирование", "Тестирование интерфейсов"],
                image=program_cover, hero_image=program_cover,
                category="bachelor", is_active=True, is_published=True,
            ),
            News(
                slug="demo-campus-lab-news", title="ДЕМО — Лаборатория представила прототип",
                excerpt="Вымышленная команда показала эскиз навигации для кампуса.",
                content="<p>" + NOTICE + "</p><p>Команда показала карту вымышленных аудиторий и собрала идеи для следующей версии.</p>",
                category="События", cover_image=news_cover,
                status="published", publish_date=datetime.utcnow(),
                is_active=True,
            ),
            Event(
                slug="demo-campus-lab-workshop", title="ДЕМО — Воркшоп по навигации в кампусе",
                excerpt="Вымышленный воркшоп по созданию простого прототипа.",
                content="<p>" + NOTICE + "</p><p>Участники нарисуют маршрут, обсудят его и покажут прототип.</p>",
                category="Гостевые лекции", event_date=date.today() + timedelta(days=14),
                event_time="14:00", location="Демо-аудитория A-01 (вымышленная)",
                organizer="Демо-команда портала", cover_image=event_cover,
                status="published", is_active=True,
            ),
            Document(
                title=DOCUMENT_TITLE,
                description="Вымышленный план воркшопа Лаборатории кампусных проектов. " + NOTICE,
                file_path="/uploads/documents/" + PDF_NAME,
                file_name=PDF_NAME, file_size=len(pdf), file_type="application/pdf",
                category="forms", version="demo-1", is_active=True, is_published=False,
            ),
        ])
        db.commit()
    engine.dispose()
    print("Demo content seeded. The workshop PDF starts as a draft.", flush=True)
    os.execv(sys.executable, [sys.executable, "-m", "uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"])


if __name__ == "__main__":
    main()
