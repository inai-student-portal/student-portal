"""Load the curated INAI snapshot into the loopback demo database only."""
from datetime import date, datetime
from html import escape
import json
import os
from pathlib import Path
import shutil
from urllib.parse import urlsplit
from urllib.error import URLError
from urllib.request import urlopen

DATABASE_URL = "sqlite:////demo/portal.db"
UPLOAD_DIR = Path("/demo/uploads")
CONTENT_DIR = Path(__file__).resolve().parents[1] / "demo_content"
PREVIOUS_DEMO_SLUGS = (
    ("Program", "demo-campus-projects-lab"),
    ("News", "demo-campus-lab-news"),
    ("Event", "demo-campus-lab-workshop"),
)


def require_demo():
    if (
        os.getenv("PORTAL_DEMO") != "1"
        or os.getenv("DATABASE_URL") != DATABASE_URL
        or os.getenv("UPLOAD_DIR") != str(UPLOAD_DIR)
        or not os.path.ismount("/demo")
        or Path("/demo").is_symlink()
    ):
        raise SystemExit("Run only inside the isolated backend from docker-compose.demo.yml.")


def official_url(value):
    url = urlsplit(value)
    if url.scheme != "https" or url.netloc != "inai.kg":
        raise ValueError(f"Expected a first-party INAI source: {value}")
    return value


def require_running_demo():
    require_demo()
    try:
        with urlopen('http://127.0.0.1:8000/ready', timeout=2) as response:
            if response.status != 200:
                raise OSError('Demo readiness check failed')
    except (URLError, OSError) as exc:
        raise SystemExit('Wait for the running demo backend to become healthy.') from exc


def original_text(row):
    paragraphs = [row["excerpt"], *row["paragraphs"]]
    source = escape(official_url(row["source_url"]), quote=True)
    return "".join(f"<p>{escape(p)}</p>" for p in paragraphs) + f'<p><a href="{source}">Источник: INAI.KG</a></p>'


def copy_cover(category, name):
    if not name or Path(name).name != name or not name.endswith(".webp"):
        raise ValueError(f"Expected a bundled WebP cover: {name}")
    folder = UPLOAD_DIR / category
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / ("inai-public-" + name)
    if not target.exists():
        shutil.copyfile(CONTENT_DIR / "covers" / name, target)
    return f"/uploads/{category}/{target.name}"


def illustrative_cover(category, name, order):
    from PIL import Image, ImageDraw

    folder = UPLOAD_DIR / category
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / ("inai-public-" + name + ".webp")
    if not target.exists():
        colors = [("#16214f", "#577bf0"), ("#164251", "#65d5c9"), ("#28214c", "#ab9dea"), ("#243a5c", "#edb866")]
        background, accent = colors[order % len(colors)]
        image = Image.new("RGB", (960, 540), background)
        draw = ImageDraw.Draw(image)
        for i in range(5):
            x = 225 + i * 108
            y = 56 + ((i + order) % 3) * 86
            draw.rounded_rectangle((x, y, x + 208, y + 208), radius=28, outline=accent, width=4)
            draw.ellipse((x + 52, y + 52, x + 73, y + 73), fill=accent)
        draw.line([(65, 445), (235, 407), (325, 456), (555, 368), (814, 406), (910, 319)], fill=accent, width=5)
        image.save(target, quality=80)
    return f"/uploads/{category}/{target.name}"


def seed_public_content(db):
    """Add missing records without overwriting edits, users, or uploaded documents."""
    require_demo()
    from src.models import Club, Document, Event, News, Page, Partner, Program, Setting, Teacher

    data = json.loads((CONTENT_DIR / "inai_public.json").read_text(encoding="utf-8"))
    added = 0

    def add_if_missing(model, key, values):
        nonlocal added
        if db.query(model).filter(getattr(model, key) == values[key]).first() is None:
            db.add(model(**values))
            added += 1

    for order, row in enumerate(data["programs"]):
        official_url(row["source_url"])
        cover = illustrative_cover("programs", row["slug"], order)
        values = {k: v for k, v in row.items() if k != "source_url"}
        add_if_missing(Program, "slug", dict(values, image=cover, hero_image=cover, order=order, is_active=True, is_published=True))

    for row in data["news"]:
        official_url(row["cover_source"])
        add_if_missing(News, "slug", dict(
            slug=row["slug"], title=row["title"], excerpt=row["excerpt"], content=original_text(row),
            category=row["category"], cover_image=copy_cover("news", row["cover"]),
            publish_date=datetime.fromisoformat(row["publish_date"]), status="published", is_active=True,
        ))

    for row in data["events"]:
        if row["cover"]:
            official_url(row["cover_source"])
            cover = copy_cover("events", row["cover"])
        else:
            cover = illustrative_cover("events", "open-day", 1)
        add_if_missing(Event, "slug", dict(
            slug=row["slug"], title=row["title"], excerpt=row["excerpt"], content=original_text(row),
            category=row["category"], cover_image=cover, event_date=date.fromisoformat(row["event_date"]),
            event_time=row.get("event_time"), location=row.get("location"), organizer=row.get("organizer"),
            status="published", is_active=True,
        ))

    # A clearly labelled fictional CMS page makes the Pages list non-empty
    # for reviewers and allows a complete editor -> published preview tour.
    add_if_missing(Page, "slug", dict(
        slug="demo-student-portal-guide",
        title="ДЕМО — Возможности студенческого портала",
        content="<p>Это вымышленная страница для демонстрации редактора портала. "
                "Она не является официальной публикацией INAI.</p>"
                "<p>Администратор может изменить текст, опубликовать его "
                "и затем открыть страницу для просмотра.</p>",
        content_blocks=[{
            "type": "text",
            "content": "<p>Демонстрационная страница CMS. "
                       "Содержимое можно изменять в панели администратора.</p>",
            "layout": "left",
            "image_url": "",
        }],
        template_type="default", show_in_menu=False, menu_location="none",
        menu_order=0, is_active=True, is_published=True,
    ))

    for order, row in enumerate(data["documents"]):
        official_url(row["file_path"])
        add_if_missing(Document, "file_path", dict(row, file_type="application/pdf", author="INAI.KG", order=order, is_active=True, is_published=True))

    # Remove public visibility of only the two withdrawn snapshot links on refresh.
    # Keep the records for admin review, and don't touch a staff replacement PDF.
    withdrawn_demo_links = {
        "inai-admission-rules-2026-27.pdf": "%D0%9F%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0%20%D0%BF%D1%80%D0%B8%D0%B5%D0%BC%D0%B0%202026-2027.pdf",
        "inai-tuition-2026-27.pdf": "%D0%9F%D1%80%D0%B5%D0%B9%D1%81%D0%BA%D1%83%D1%80%D0%B0%D0%BD%D1%82%202026%D0%B3.-2027%D0%B3..pdf",
    }
    for filename, tail in withdrawn_demo_links.items():
        row = db.query(Document).filter_by(
            file_name=filename, author="INAI.KG", version="2026/27",
            file_path="https://inai.kg/uploads/filemanager/" + tail,
        ).first()
        if row is not None:
            row.is_published = False

    official_url(data["clubs_source"])
    for row in data["clubs"]:
        # Existing installations can already have a hand-created club with this name.
        if db.query(Club).filter(Club.name == row["name"]).first() is None:
            add_if_missing(Club, "slug", dict(row, is_active=True))

    for order, row in enumerate(data["directory"]):
        official_url(row["source_url"])
        official_url(row["cover_source"])
        photo = copy_cover("teachers", row["cover"])
        values = {k: v for k, v in row.items() if k not in {"source_url", "cover_source", "cover"}}
        add_if_missing(Teacher, "full_name", dict(values, photo=photo, order=order, is_active=True))

    for order, row in enumerate(data["partners"]):
        official_url(row["source_url"])
        values = {k: v for k, v in row.items() if k != "source_url"}
        add_if_missing(Partner, "title", dict(values, order=order, is_active=True))

    official_url(data["contacts_source"])
    for category, settings in data["settings"].items():
        for key, value in settings.items():
            add_if_missing(Setting, "key", dict(key=key, value=value, category=category))

    # Retire only the three well-known fictional cards from the previous demo.
    models = {m.__name__: m for m in (Program, News, Event)}
    for name, slug in PREVIOUS_DEMO_SLUGS:
        row = db.query(models[name]).filter(models[name].slug == slug).first()
        if row is not None:
            row.is_active = False
    return added


def main():
    require_running_demo()
    if not Path("/demo/portal.db").is_file():
        raise SystemExit("Start the demo backend before importing public content.")
    from src.config.database import SessionLocal

    with SessionLocal() as db:
        added = seed_public_content(db)
        db.commit()
    print(f"INAI demo snapshot ready. Added {added} records. Demo accounts were not changed.")


if __name__ == "__main__":
    main()
