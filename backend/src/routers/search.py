"""Anonymous search over *public* CMS content only.

The same visibility predicates used by public detail/list endpoints determine
which records can be searched. No student accounts, resumes, audit data, or
unpublished CMS records are queried.
"""
from datetime import datetime
from html import unescape
import re
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from src.config.database import get_db
from src.models.event import Event
from src.models.news import News
from src.models.page import Page
from src.routers.news import visible_news

router = APIRouter(prefix="/api/search", tags=["Public search"])


class SearchHit(BaseModel):
    kind: Literal["news", "event", "page"]
    id: int
    title: str
    description: str
    link: str
    date: str | None = None


def plain_text(text: str | None) -> str:
    """Return short, readable, plain-text previews; never return raw CMS HTML."""
    return " ".join(unescape(re.sub(r"<[^>]+>", " ", text or "")).split())


def page_text(page: Page) -> str:
    blocks = page.content_blocks if isinstance(page.content_blocks, list) else []
    chunks = [
        block.get("content", "")
        for block in blocks
        if isinstance(block, dict) and isinstance(block.get("content"), str)
    ]
    return " ".join(chunks + [page.content or ""])


@router.get("", response_model=list[SearchHit])
def search_public_content(
    q: str = Query(..., min_length=1, max_length=120),
    limit: int = Query(30, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Unicode-aware case-insensitive substring search, safely scoped to public data.

    Iterate a bounded batch at a time to support Cyrillic/Kyrgyz case folding in
    both SQLite and PostgreSQL. Stop per category after the requested hit limit.
    """
    needle = q.strip().casefold()
    if not needle:
        return []

    found: list[tuple[int, datetime, SearchHit]] = []

    news_query = db.query(News).filter(visible_news()).order_by(News.created_at.desc())
    for article in news_query.yield_per(100):
        fields = [article.title, article.excerpt, article.content]
        if not any(needle in (field or "").casefold() for field in fields):
            continue
        preview = plain_text(article.excerpt or article.content)[:240]
        hit = SearchHit(
            kind="news", id=article.id, title=article.title, description=preview,
            link=f"/news/{article.id}",
            date=(article.publish_date or article.created_at).date().isoformat()
            if (article.publish_date or article.created_at) else None,
        )
        found.append((0 if needle in article.title.casefold() else 1,
                      article.created_at or datetime.min, hit))
        if sum(item[2].kind == "news" for item in found) >= limit:
            break

    events_query = db.query(Event).filter(
        Event.is_active.is_(True), Event.status == "published"
    ).order_by(Event.created_at.desc())
    for event in events_query.yield_per(100):
        fields = [event.title, event.excerpt, event.content, event.location]
        if not any(needle in (field or "").casefold() for field in fields):
            continue
        preview = plain_text(event.excerpt or event.content)[:240]
        hit = SearchHit(
            kind="event", id=event.id, title=event.title, description=preview,
            link=f"/events/{event.id}",
            date=event.event_date.isoformat() if event.event_date else None,
        )
        found.append((0 if needle in event.title.casefold() else 1,
                      event.created_at or datetime.min, hit))
        if sum(item[2].kind == "event" for item in found) >= limit:
            break

    pages_query = db.query(Page).filter(
        Page.is_active.is_(True), Page.is_published.is_(True)
    ).order_by(Page.created_at.desc())
    for page in pages_query.yield_per(100):
        body = page_text(page)
        fields = [page.title, page.meta_description, body]
        if not any(needle in (field or "").casefold() for field in fields):
            continue
        preview = plain_text(page.meta_description or body)[:240]
        hit = SearchHit(
            kind="page", id=page.id, title=page.title, description=preview,
            link=f"/pages/{page.slug}",
            date=None,
        )
        found.append((0 if needle in page.title.casefold() else 1,
                      page.created_at or datetime.min, hit))
        if sum(item[2].kind == "page" for item in found) >= limit:
            break

    found.sort(key=lambda row: (row[0], -row[1].timestamp() if row[1] != datetime.min else 0))
    return [item[2] for item in found[:limit]]
