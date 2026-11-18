from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from scripts import demo_public_content as snapshot
from src.config.database import Base
from src.models import Document, Program


def test_demo_refresh_unpublishes_removed_source_without_touching_staff_replacements(monkeypatch, tmp_path):
    monkeypatch.setattr(snapshot, "require_demo", lambda: None)
    monkeypatch.setattr(snapshot, "UPLOAD_DIR", tmp_path)
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    withdrawn = (
        "https://inai.kg/uploads/filemanager/"
        "%D0%9F%D1%80%D0%B0%D0%B2%D0%B8%D0%BB%D0%B0%20%D0%BF%D1%80%D0%B8%D0%B5%D0%BC%D0%B0%202026-2027.pdf"
    )
    with Session(engine) as db:
        for title, path in [("Withdrawn link", withdrawn), ("Replacement", "/uploads/documents/replacement.pdf")]:
            db.add(Document(
                title=title, file_path=path, file_name="inai-admission-rules-2026-27.pdf",
                file_type="application/pdf", category="regulations", author="INAI.KG", version="2026/27",
                is_published=True, is_active=True,
            ))
        db.commit()

        assert snapshot.seed_public_content(db) > 0
        db.commit()
        assert snapshot.seed_public_content(db) == 0
        db.commit()

        records = {row.title: row for row in db.query(Document).all()}
        assert records["Withdrawn link"].is_published is False
        assert records["Replacement"].is_published is True
        assert "Прейскурант КГИПИ на 2026/27" not in records
        assert db.query(Program).count() == 8
    engine.dispose()
