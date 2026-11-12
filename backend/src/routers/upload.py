"""Administrative uploads: content-verified and confined to media storage."""
import os
from pathlib import Path
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from src.config.database import get_db
from src.models.document import Document
from src.models.news import News
from src.models.event import Event
from src.models.club import Club
from src.models.teacher import Teacher
from src.models.program import Program
from src.models.partner import Partner
from src.models.page import Page
from src.models.user import User
from src.schemas.upload import UploadResponse, DeleteFileRequest
from src.utils.dependencies import require_admin
from src.utils.permissions import require_permission
from src.utils.media_validation import validate_upload

router = APIRouter(prefix="/api/admin/upload", tags=["Upload"])

# Keep mutable for legacy tests; production can select an absolute media volume.
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "uploads"))
MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_TEACHER_PHOTO_SIZE = 10 * 1024 * 1024
MAX_DOCUMENT_SIZE = 50 * 1024 * 1024
PUBLIC_IMAGE_DIRS = {"news", "events", "clubs", "teachers", "programs", "partners", "pages"}
ALLOWED_CATEGORIES = PUBLIC_IMAGE_DIRS | {"documents"}


def _store(file: UploadFile, category: str, max_bytes: int) -> UploadResponse:
    if category not in ALLOWED_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid upload category")
    contents, media_type = validate_upload(
        file, is_document=(category == "documents"), max_bytes=max_bytes
    )
    extension = Path(file.filename or "").suffix.lower()
    filename = f"{uuid.uuid4().hex}{extension}"
    folder = UPLOAD_DIR / category
    folder.mkdir(parents=True, exist_ok=True)
    destination = folder / filename
    # Never overwrite existing data, never follow a symlink.
    flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY
    if hasattr(os, "O_NOFOLLOW"):
        flags |= os.O_NOFOLLOW
    fd = os.open(destination, flags, 0o600 if category == "documents" else 0o644)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(contents)
            stream.flush()
            os.fsync(stream.fileno())
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    return UploadResponse(
        filename=filename,
        url=f"/uploads/{category}/{filename}",
        size=len(contents),
        content_type=media_type,
    )


@router.post("/news", response_model=UploadResponse)
async def upload_news_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission('news:manage')),
):
    return _store(file, "news", MAX_FILE_SIZE)


@router.post("/events", response_model=UploadResponse)
async def upload_event_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission('events:manage')),
):
    return _store(file, "events", MAX_FILE_SIZE)


@router.post("/clubs", response_model=UploadResponse)
async def upload_club_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _store(file, "clubs", MAX_FILE_SIZE)


@router.post("/teachers", response_model=UploadResponse)
async def upload_teacher_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _store(file, "teachers", MAX_TEACHER_PHOTO_SIZE)


@router.post("/programs", response_model=UploadResponse)
async def upload_program_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _store(file, "programs", MAX_FILE_SIZE)


@router.post("/documents", response_model=UploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _store(file, "documents", MAX_DOCUMENT_SIZE)


@router.post("/partners", response_model=UploadResponse)
async def upload_partner_logo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _store(file, "partners", MAX_TEACHER_PHOTO_SIZE)


@router.post("/pages", response_model=UploadResponse)
async def upload_page_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _store(file, "pages", MAX_TEACHER_PHOTO_SIZE)


def _resolve_upload_path(file_path: str) -> Path:
    # Accept existing frontend URLs and relative storage paths; reject all else.
    relative = file_path.lstrip("/")
    if not relative.startswith("uploads/") or "\\" in relative or "\x00" in relative:
        raise HTTPException(status_code=400, detail="Invalid media path")
    parts = Path(relative).parts
    if len(parts) != 3 or parts[0] != "uploads" or parts[1] not in ALLOWED_CATEGORIES:
        raise HTTPException(status_code=400, detail="Invalid media path")
    if parts[2] in ("", ".", "..") or Path(parts[2]).name != parts[2]:
        raise HTTPException(status_code=400, detail="Invalid media path")
    base = UPLOAD_DIR.resolve()
    destination = (base / parts[1] / parts[2]).resolve()
    if not destination.is_relative_to(base) or not destination.is_file():
        raise HTTPException(status_code=404, detail="Media file not found")
    return destination


@router.delete("/file")
async def delete_file(
    request: DeleteFileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    destination = _resolve_upload_path(request.file_path)
    # Do not destroy media referenced by live OR archived content. Archiving
    # must never cause irreversible data loss when records are restored.
    filename = destination.name
    category = destination.parent.name
    variants = (f"/uploads/{category}/{filename}", f"uploads/{category}/{filename}")

    references = {
        "documents": [(Document, Document.file_path)],
        "news": [(News, News.cover_image)],
        "events": [(Event, Event.cover_image)],
        "clubs": [(Club, Club.image_url), (Club, Club.leader_image)],
        "teachers": [(Teacher, Teacher.photo)],
        "programs": [(Program, Program.image), (Program, Program.hero_image)],
        "partners": [(Partner, Partner.logo)],
    }
    for model, column in references.get(category, []):
        if db.query(model.id).filter(column.in_(variants)).first():
            raise HTTPException(status_code=409, detail="Media file is referenced by content")

    # Editors may reuse an image uploaded for one category inside a page's
    # block editor. Check all pages, not only files inside /uploads/pages.
    def contains_reference(value):
        if isinstance(value, str):
            return value in variants
        if isinstance(value, list):
            return any(contains_reference(item) for item in value)
        if isinstance(value, dict):
            return any(contains_reference(item) for item in value.values())
        return False

    for (blocks,) in db.query(Page.content_blocks).all():
        if contains_reference(blocks):
            raise HTTPException(status_code=409, detail="Media file is referenced by page content")

    # Legacy rich-text content can also include embedded media URLs.
    for model, columns in (
        (Page, (Page.content,)),
        (News, (News.content,)),
        (Event, (Event.content,)),
        (Program, (Program.intro_text, Program.career_text, Program.conclusion_text)),
    ):
        for column in columns:
            for url in variants:
                if db.query(model.id).filter(column.contains(url)).first():
                    raise HTTPException(status_code=409, detail="Media file is referenced by content")

    destination.unlink()
    return {"message": "File deleted successfully"}
