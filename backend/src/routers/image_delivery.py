"""Images attached to public records are public; draft uploads require staff."""
import re
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session

from src.config.database import get_db
from src.models.club import Club
from src.models.event import Event
from src.models.news import News
from src.models.page import Page
from src.models.partner import Partner
from src.models.program import Program
from src.models.teacher import Teacher
from src.routers.upload import PUBLIC_IMAGE_DIRS, UPLOAD_DIR
from src.utils.dependencies import get_current_user
from src.utils.permissions import has_permission

router = APIRouter()
_FILE = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,200}")


def public_image(db, category, urls):
    def referenced_by_page():
        for content, in db.query(Page.content_blocks).filter(Page.is_active.is_(True), Page.is_published.is_(True)):
            if any(isinstance(block, dict) and block.get("type") in ("image", "text-image")
                   and block.get("image_url") in urls for block in (content or [])):
                return True
        return False

    if category == "pages":
        return referenced_by_page()
    fields = {
        "news": (News, [News.cover_image], [News.status == "published",
                  or_(News.publish_date.is_(None), News.publish_date <= datetime.utcnow())]),
        "events": (Event, [Event.cover_image], [Event.status == "published"]),
        "partners": (Partner, [Partner.logo], []),
        "clubs": (Club, [Club.image_url, Club.leader_image], []),
        "teachers": (Teacher, [Teacher.photo], []),
        "programs": (Program, [Program.image, Program.hero_image], [Program.is_published.is_(True)]),
    }
    model, columns, conditions = fields[category]
    direct = db.query(model.id).filter(model.is_active.is_(True), *conditions,
                                       or_(*(column.in_(urls) for column in columns))).first() is not None
    return direct or referenced_by_page()


@router.api_route("/uploads/{category}/{filename}", methods=["GET", "HEAD"], include_in_schema=False)
def deliver_image(category: str, filename: str, request: Request, db: Session = Depends(get_db)):
    missing = HTTPException(status_code=404, detail="File not found")
    if category not in PUBLIC_IMAGE_DIRS or not _FILE.fullmatch(filename) or ".." in filename:
        raise missing
    directory = UPLOAD_DIR / category
    path = directory / filename
    if not path.is_file() or path.is_symlink() or path.resolve().parent != directory.resolve():
        raise missing
    relative = "/uploads/" + category + "/" + filename
    urls = [relative, relative.lstrip("/"), str(request.base_url).rstrip("/") + relative]
    if not public_image(db, category, urls):
        try:
            user = get_current_user(request, None, db)
        except HTTPException:
            raise missing from None
        if not has_permission(user.role, category + ":manage"):
            raise missing
    return FileResponse(path, headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})
