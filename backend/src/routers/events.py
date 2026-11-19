from src.schemas.cms_qa import has_visible_text, blocks_have_content
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.exc import IntegrityError
from src.utils.cms_slugs import canonical_slug
from src.utils.cms_directory import active_staff, validate_staff
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_, func
from typing import List, Literal, Optional
from datetime import datetime, timedelta, timezone
from src.config.database import get_db
from src.models.user import User
from src.models.event import Event
from src.schemas.event import EventCreate, EventUpdate, EventResponse, EventListItem, PublicEventCatalog
from src.utils.permissions import require_permission
from src.utils.audit import record_audit

router = APIRouter(prefix="/api/admin/events", tags=["Events"])


# Editors may manage only their assigned content category.
require_admin = require_permission("events:manage")


def upcoming_events(now: datetime | None = None):
    """Today's and future events: legacy records lack an ending time."""
    local_day = (now or datetime.now(timezone(timedelta(hours=6)))).date()
    return Event.event_date >= local_day


def past_events(now: datetime | None = None):
    """An event becomes past the following day, not a minute after it starts."""
    local_day = (now or datetime.now(timezone(timedelta(hours=6)))).date()
    return Event.event_date < local_day


def validate_event_publication(title, content, blocks=None, menu=False, location="none"):
    if not title or not title.strip():
        raise HTTPException(status_code=422, detail="Введите название.")
    if not (blocks_have_content(blocks) if blocks else has_visible_text(content)):
        raise HTTPException(status_code=422, detail="Добавьте видимый текст или изображение.")
    if menu and location not in {"about", "applicants", "students", "alumni"}:
        raise HTTPException(status_code=422, detail="Выберите раздел меню.")


@router.get("", response_model=List[EventListItem])
def list_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    status: Optional[str] = Query(None, pattern="^(draft|published|archived)$"),
    category: Optional[str] = None,
    search: Optional[str] = Query(None, max_length=120),
    sort: Literal["default", "newest", "oldest"] = "default",
    archived_items: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List all events with filtering (admin only)
    """
    query = db.query(Event).filter(Event.is_active.is_(not archived_items))

    # Filter by status
    if status:
        query = query.filter(Event.status == status)

    # Filter by category
    if category and category != "Все категории":
        query = query.filter(Event.category == category)

    # Search by title
    if search and search.strip():
        term = search.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        query = query.filter(Event.title.ilike(f'%{term}%', escape='\\'))

    # Order by featured first, then by event date
    ordering = {"default": (Event.is_featured.desc(), Event.event_date.desc(), Event.id.desc()),
                "newest": (Event.created_at.desc(), Event.id.desc()),
                "oldest": (Event.created_at.asc(), Event.id.asc())}
    query = query.order_by(*ordering[sort])

    # Pagination
    events_list = query.offset(skip).limit(limit).all()

    return events_list


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get single event by ID (admin only)
    """
    event = db.query(Event).filter(Event.id == event_id, Event.is_active == True).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )
    return event


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    event_data: EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Create new event (admin only)
    """
    if event_data.status == "published":
        validate_event_publication(event_data.title, event_data.content)

    # Resolve the actual slug before checking uniqueness (including archived rows).
    slug = canonical_slug(event_data.title, event_data.slug)
    if db.query(Event).filter(Event.slug == slug).first():
        raise HTTPException(status_code=409, detail="Event with this slug already exists")

    validate_staff(db, event_data.organizer_teacher_id)

    # Create new event
    new_event = Event(
        title=event_data.title,
        slug=slug,
        excerpt=event_data.excerpt,
        content=event_data.content,
        translations=event_data.model_dump()["translations"],
        organizer_teacher_id=event_data.organizer_teacher_id,
        category=event_data.category,
        tags=event_data.tags,
        status=event_data.status,
        event_date=event_data.event_date,
        event_time=event_data.event_time,
        location=event_data.location,
        organizer=event_data.organizer,
        cover_image=event_data.cover_image,
        is_featured=event_data.is_featured,
        seo_title=event_data.seo_title,
        seo_description=event_data.seo_description,
        seo_keywords=event_data.seo_keywords,
        author_id=current_user.id,
        views=0
    )

    try:
        db.add(new_event)
        db.flush()
        record_audit(db, current_user, "created", "event", new_event.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        # Another transaction may have claimed this unique slug after the pre-check.
        if db.query(Event).filter(Event.slug == slug).first():
            raise HTTPException(status_code=409, detail="Event with this slug already exists")
        raise
    db.refresh(new_event)

    return new_event


@router.put("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: int,
    event_data: EventUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Update event (admin only)
    """
    event = db.query(Event).filter(Event.id == event_id, Event.is_active == True).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    # Update only provided fields
    update_data = event_data.model_dump(exclude_unset=True)
    if update_data.get("status", event.status) == "published":
        validate_event_publication(update_data.get("title", event.title), update_data.get("content", event.content))
    if "organizer_teacher_id" in update_data and update_data["organizer_teacher_id"] != event.organizer_teacher_id:
        validate_staff(db, update_data["organizer_teacher_id"])
    if (update_data.get("status", event.status) == "published"
            and update_data.get("event_date", event.event_date) is None):
        raise HTTPException(status_code=422, detail="Published events require an event date")

    if "slug" in update_data:
        if update_data["slug"] is None:
            raise HTTPException(status_code=422, detail="Slug cannot be null")
        update_data["slug"] = canonical_slug(event.title, update_data["slug"])

    candidate_slug = update_data.get("slug", event.slug)
    if candidate_slug != event.slug and db.query(Event).filter(
        Event.slug == candidate_slug
    ).first():
        raise HTTPException(status_code=409, detail="Event with this slug already exists")

    try:
        for field, value in update_data.items():
            setattr(event, field, value)
        event.updated_at = datetime.utcnow()
        record_audit(db, current_user, "updated", "event", event.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.query(Event).filter(
            Event.slug == candidate_slug, Event.id != event_id
        ).first():
            raise HTTPException(status_code=409, detail="Event with this slug already exists")
        raise
    db.refresh(event)

    return event


@router.delete("/{event_id}")
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Delete (soft delete) event (admin only)
    """
    event = db.query(Event).filter(Event.id == event_id, Event.is_active == True).first()
    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    # Soft delete
    event.is_active = False
    record_audit(db, current_user, "archived", "event", event.id)
    db.commit()

    return {"message": "Event deleted successfully"}


@router.get("/slug/{slug}", response_model=EventResponse)
def get_event_by_slug(
    slug: str,
    db: Session = Depends(get_db)
):
    """
    Get event by slug (public endpoint for frontend)
    """
    event = db.query(Event).filter(
        Event.slug == slug,
        Event.is_active == True,
        Event.status == "published"
    ).first()

    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    # Atomically count page views.
    db.query(Event).filter(Event.id == event.id).update(
        {Event.views: func.coalesce(Event.views, 0) + 1},
        synchronize_session=False,
    )
    db.commit()
    db.refresh(event)
    return event


@router.get("/public/list", response_model=List[EventListItem])
def list_public_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=50),
    category: Optional[str] = None,
    upcoming: bool = False,
    db: Session = Depends(get_db)
):
    """
    List published events (public endpoint for frontend)
    """
    query = db.query(Event).filter(
        Event.is_active == True,
        Event.status == "published"
    )

    # Filter by category
    if category and category != "Все категории":
        query = query.filter(Event.category == category)

    if upcoming:
        query = query.filter(upcoming_events()).order_by(Event.event_date, Event.event_time, Event.id)
    else:
        query = query.order_by(Event.is_featured.desc(), Event.event_date.desc(), Event.id.desc())

    # Pagination
    events_list = query.offset(skip).limit(limit).all()

    return events_list


@router.get("/public/catalog", response_model=PublicEventCatalog)
def catalog_public_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=50),
    category: Optional[str] = Query(None, max_length=120),
    search: Optional[str] = Query(None, max_length=120),
    period: Literal["all", "upcoming", "past"] = "all",
    db: Session = Depends(get_db),
):
    """Paginated archive over the entire public dataset, never draft/archived rows."""
    visible = db.query(Event).filter(Event.is_active.is_(True), Event.status == 'published')
    # One local date/time rule for both the homepage and the catalog.
    if period == "past":
        visible = visible.filter(past_events())
    elif period == "upcoming":
        visible = visible.filter(upcoming_events())
    categories = sorted({
        name for (name,) in visible.with_entities(Event.category)
            .filter(Event.category.isnot(None)).distinct().all() if name and name.strip()
    })
    base = visible
    if category and category != "Все":
        base = base.filter(Event.category == category)
    # Escape wildcard syntax: searching for '%' or '_' must match them literally.
    if search and search.strip():
        term = search.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{term}%"
        base = base.filter(or_(
            Event.title.ilike(pattern, escape="\\"),
            Event.excerpt.ilike(pattern, escape="\\"),
        ))

    total = base.count()
    if period == "upcoming":
        base = base.order_by(Event.event_date, Event.event_time, Event.id)
    else:
        base = base.order_by(Event.is_featured.desc(), Event.event_date.desc(), Event.created_at.desc(), Event.id.desc())
    items = base.offset(skip).limit(limit).all()
    return {"items": items, "total": total, "categories": categories}


@router.get("/public/{event_id}", response_model=EventResponse)
def get_public_event_by_id(
    event_id: int,
    metadata: bool = False,
    db: Session = Depends(get_db)
):
    """
    Get event by ID (public endpoint for frontend)
    """
    event = db.query(Event).filter(
        Event.id == event_id,
        Event.is_active == True,
        Event.status == "published"
    ).first()

    if not event:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Event not found"
        )

    if not metadata:
        # Atomically count page views.
        db.query(Event).filter(Event.id == event.id).update(
            {Event.views: func.coalesce(Event.views, 0) + 1},
            synchronize_session=False,
        )
        db.commit()
        db.refresh(event)
    response = EventResponse.model_validate(event)
    staff = active_staff(db, event.organizer_teacher_id)
    if staff is None:
        return response.model_copy(update={"organizer_teacher_id": None})
    return response.model_copy(update={"organizer": staff.full_name})


@router.post("/{record_id}/restore", response_model=EventResponse)
def restore_event(record_id: int, db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    row = db.query(Event).filter(Event.is_active.is_(False)).filter(Event.id == record_id).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Архивная запись не найдена.")
    row.is_active = True
    row.status = "draft"
    record_audit(db, current_user, "restored", "event", row.id)
    db.commit()
    db.refresh(row)
    return row
