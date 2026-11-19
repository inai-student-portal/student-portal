from src.schemas.cms_qa import has_visible_text, blocks_have_content
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.exc import IntegrityError
from src.utils.cms_slugs import canonical_slug
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, func
from typing import List, Literal, Optional
from datetime import datetime
from src.config.database import get_db
from src.models.user import User
from src.models.news import News
from src.schemas.news import NewsCreate, NewsUpdate, NewsResponse, NewsListItem, PublicNewsCatalog
from src.utils.permissions import require_permission
from src.utils.audit import record_audit

router = APIRouter(prefix="/api/admin/news", tags=["News"])


# Editors may manage only their assigned content category.
require_admin = require_permission("news:manage")


def editable_news(db: Session, user: User, active: bool = True):
    query = db.query(News).filter(News.is_active.is_(active))
    return query.filter(News.author_id == user.id) if user.role == "news_contributor" else query


def visible_news(now: datetime | None = None):
    """Public news must be published, active and past its release time.

    Null publish_date on legacy published articles means immediately published.
    """
    effective_now = now or datetime.utcnow()
    return and_(
        News.is_active.is_(True),
        News.status == "published",
        or_(News.publish_date.is_(None), News.publish_date <= effective_now),
    )


def validate_news_publication(title, content, blocks=None, menu=False, location="none"):
    if not title or not title.strip():
        raise HTTPException(status_code=422, detail="Введите название.")
    if not (blocks_have_content(blocks) if blocks else has_visible_text(content)):
        raise HTTPException(status_code=422, detail="Добавьте видимый текст или изображение.")
    if menu and location not in {"about", "applicants", "students", "alumni"}:
        raise HTTPException(status_code=422, detail="Выберите раздел меню.")


@router.get("", response_model=List[NewsListItem])
def list_news(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    status: Optional[str] = Query(None, pattern="^(draft|published|scheduled|archived)$"),
    category: Optional[str] = None,
    search: Optional[str] = Query(None, max_length=120),
    sort: Literal["default", "newest", "oldest"] = "default",
    archived_items: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List all news with filtering (admin only)
    """
    query = editable_news(db, current_user, active=not archived_items)

    # Filter by status
    if status == "scheduled":
        query = query.filter(News.status == "published", News.publish_date > datetime.utcnow())
    elif status == "published":
        query = query.filter(News.status == "published", or_(News.publish_date.is_(None), News.publish_date <= datetime.utcnow()))
    elif status:
        query = query.filter(News.status == status)

    # Filter by category
    if category and category != "Все категории":
        query = query.filter(News.category == category)

    # Search by title
    if search and search.strip():
        term = search.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        query = query.filter(News.title.ilike(f'%{term}%', escape='\\'))

    # Order by pinned first, then by created date
    ordering = {"default": (News.is_pinned.desc(), News.created_at.desc(), News.id.desc()),
                "newest": (News.created_at.desc(), News.id.desc()),
                "oldest": (News.created_at.asc(), News.id.asc())}
    query = query.order_by(*ordering[sort])

    # Pagination
    news_list = query.offset(skip).limit(limit).all()

    return news_list


@router.get("/{news_id}", response_model=NewsResponse)
def get_news(
    news_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get single news item by ID (admin only)
    """
    news = editable_news(db, current_user).filter(News.id == news_id).first()
    if not news:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="News not found"
        )
    return news


@router.post("", response_model=NewsResponse, status_code=status.HTTP_201_CREATED)
def create_news(
    news_data: NewsCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Create new news item (admin only)
    """
    if news_data.status == "published":
        validate_news_publication(news_data.title, news_data.content)

    # Resolve the actual slug before checking uniqueness (including archived rows).
    slug = canonical_slug(news_data.title, news_data.slug)
    if db.query(News).filter(News.slug == slug).first():
        raise HTTPException(status_code=409, detail="News with this slug already exists")

    # Create new news
    new_news = News(
        title=news_data.title,
        slug=slug,
        excerpt=news_data.excerpt,
        content=news_data.content,
        translations=news_data.model_dump()["translations"],
        related_ids=news_data.related_ids,
        category=news_data.category,
        tags=news_data.tags,
        status=news_data.status,
        publish_date=news_data.publish_date,
        cover_image=news_data.cover_image,
        is_pinned=news_data.is_pinned,
        seo_title=news_data.seo_title,
        seo_description=news_data.seo_description,
        seo_keywords=news_data.seo_keywords,
        author_id=current_user.id,
        views=0
    )

    try:
        db.add(new_news)
        db.flush()
        record_audit(db, current_user, "created", "news", new_news.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        # Another transaction may have claimed this unique slug after the pre-check.
        if db.query(News).filter(News.slug == slug).first():
            raise HTTPException(status_code=409, detail="News with this slug already exists")
        raise
    db.refresh(new_news)

    return new_news


@router.put("/{news_id}", response_model=NewsResponse)
def update_news(
    news_id: int,
    news_data: NewsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Update news item (admin only)
    """
    news = editable_news(db, current_user).filter(News.id == news_id).first()
    if not news:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="News not found"
        )

    # Update only provided fields
    update_data = news_data.model_dump(exclude_unset=True)
    if update_data.get("status", news.status) == "published":
        validate_news_publication(update_data.get("title", news.title), update_data.get("content", news.content))

    if "slug" in update_data:
        if update_data["slug"] is None:
            raise HTTPException(status_code=422, detail="Slug cannot be null")
        update_data["slug"] = canonical_slug(news.title, update_data["slug"])

    candidate_slug = update_data.get("slug", news.slug)
    if candidate_slug != news.slug and db.query(News).filter(
        News.slug == candidate_slug
    ).first():
        raise HTTPException(status_code=409, detail="News with this slug already exists")

    try:
        for field, value in update_data.items():
            setattr(news, field, value)
        news.updated_at = datetime.utcnow()
        record_audit(db, current_user, "updated", "news", news.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.query(News).filter(
            News.slug == candidate_slug, News.id != news_id
        ).first():
            raise HTTPException(status_code=409, detail="News with this slug already exists")
        raise
    db.refresh(news)

    return news


@router.delete("/{news_id}")
def delete_news(
    news_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Delete (soft delete) news item (admin only)
    """
    news = editable_news(db, current_user).filter(News.id == news_id).first()
    if not news:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="News not found"
        )

    # Soft delete
    news.is_active = False
    record_audit(db, current_user, "archived", "news", news.id)
    db.commit()

    return {"message": "News deleted successfully"}


@router.get("/slug/{slug}", response_model=NewsResponse)
def get_news_by_slug(
    slug: str,
    db: Session = Depends(get_db)
):
    """
    Get news by slug (public endpoint for frontend)
    """
    news = db.query(News).filter(
        News.slug == slug,
        visible_news()
    ).first()

    if not news:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="News not found"
        )

    # Atomic increment: concurrent page loads must not overwrite one another.
    db.query(News).filter(News.id == news.id).update(
        {News.views: func.coalesce(News.views, 0) + 1},
        synchronize_session=False,
    )
    db.commit()
    db.refresh(news)
    return news


@router.get("/public/list", response_model=List[NewsListItem])
def list_public_news(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=50),
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    List published news (public endpoint for frontend)
    """
    query = db.query(News).filter(
        visible_news()
    )

    # Filter by category
    if category and category != "Все категории":
        query = query.filter(News.category == category)

    # Order by pinned first, then by publish date
    query = query.order_by(News.is_pinned.desc(), News.publish_date.desc(), News.created_at.desc())

    # Pagination
    news_list = query.offset(skip).limit(limit).all()

    return news_list


@router.get("/public/catalog", response_model=PublicNewsCatalog)
def catalog_public_news(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=50),
    category: Optional[str] = Query(None, max_length=120),
    search: Optional[str] = Query(None, max_length=120),
    db: Session = Depends(get_db),
):
    """Paginated archive over the entire public dataset, never draft/archived rows."""
    visible = db.query(News).filter(visible_news())
    categories = sorted({
        name for (name,) in db.query(News.category)
            .filter(visible_news(), News.category.isnot(None))
            .distinct().all() if name and name.strip()
    })
    base = visible
    if category and category != "Все":
        base = base.filter(News.category == category)
    # Escape wildcard syntax: searching for '%' or '_' must match them literally.
    if search and search.strip():
        term = search.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{term}%"
        base = base.filter(or_(
            News.title.ilike(pattern, escape="\\"),
            News.excerpt.ilike(pattern, escape="\\"),
        ))

    total = base.count()
    items = base.order_by(News.is_pinned.desc(), News.publish_date.desc(), News.created_at.desc(), News.id.desc()).offset(skip).limit(limit).all()
    return {"items": items, "total": total, "categories": categories}


@router.get("/public/{news_id}", response_model=NewsResponse)
def get_public_news_by_id(
    news_id: int,
    metadata: bool = False,
    db: Session = Depends(get_db)
):
    """
    Get news by ID (public endpoint for frontend)
    """
    news = db.query(News).filter(
        News.id == news_id,
        visible_news()
    ).first()

    if not news:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="News not found"
        )

    if not metadata:
        # Atomic increment: concurrent page loads must not overwrite one another.
        db.query(News).filter(News.id == news.id).update(
            {News.views: func.coalesce(News.views, 0) + 1},
            synchronize_session=False,
        )
        db.commit()
        db.refresh(news)
    return news


@router.get("/public/{news_id}/related", response_model=List[NewsListItem])
def get_related_news(news_id: int, db: Session = Depends(get_db)):
    query = db.query(News).filter(visible_news())
    article = query.filter(News.id == news_id).first()
    if article is None:
        raise HTTPException(status_code=404, detail="News not found")
    if article.related_ids is not None:
        ids = list(dict.fromkeys(i for i in article.related_ids if i != news_id))[:3]
        records = {item.id: item for item in query.filter(News.id.in_(ids)).all()}
        return [records[i] for i in ids if i in records]
    return query.filter(News.id != news_id).order_by(
        News.is_pinned.desc(), News.publish_date.desc().nullslast(), News.id.desc()
    ).limit(2).all()


@router.post("/{record_id}/restore", response_model=NewsResponse)
def restore_news(record_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    row = editable_news(db, current_user, active=False).filter(News.id == record_id).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Архивная запись не найдена.")
    row.is_active = True
    row.status = "draft"
    record_audit(db, current_user, "restored", "news", row.id)
    db.commit()
    db.refresh(row)
    return row
