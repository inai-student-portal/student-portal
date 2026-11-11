from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from typing import List, Optional
from datetime import datetime
from src.config.database import get_db
from src.models.user import User
from src.models.event import Event
from src.schemas.event import EventCreate, EventUpdate, EventResponse, EventListItem
from src.utils.permissions import require_permission
from src.utils.audit import record_audit

router = APIRouter(prefix="/api/admin/events", tags=["Events"])


# Editors may manage only their assigned content category.
require_admin = require_permission("events:manage")


def generate_slug(title: str) -> str:
    """
    Generate URL-friendly slug from title
    """
    import re
    slug = title.lower()
    slug = re.sub(r'[^\w\s-]', '', slug)
    slug = re.sub(r'[-\s]+', '-', slug)
    return slug.strip('-')


@router.get("", response_model=List[EventListItem])
def list_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    status: Optional[str] = Query(None, pattern="^(draft|published|archived)$"),
    category: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List all events with filtering (admin only)
    """
    query = db.query(Event).filter(Event.is_active == True)

    # Filter by status
    if status:
        query = query.filter(Event.status == status)

    # Filter by category
    if category and category != "Все категории":
        query = query.filter(Event.category == category)

    # Search by title
    if search:
        query = query.filter(Event.title.ilike(f"%{search}%"))

    # Order by featured first, then by event date
    query = query.order_by(Event.is_featured.desc(), Event.event_date.desc())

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
    # Check if slug already exists
    existing_event = db.query(Event).filter(Event.slug == event_data.slug).first()
    if existing_event:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Event with this slug already exists"
        )

    # Auto-generate slug if not provided or empty
    slug = event_data.slug if event_data.slug else generate_slug(event_data.title)

    # Create new event
    new_event = Event(
        title=event_data.title,
        slug=slug,
        excerpt=event_data.excerpt,
        content=event_data.content,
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

    db.add(new_event)
    db.flush()
    record_audit(db, current_user, "created", "event", new_event.id)
    db.commit()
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

    # Check if slug is being changed and if it's already taken
    if "slug" in update_data and update_data["slug"] != event.slug:
        existing_event = db.query(Event).filter(Event.slug == update_data["slug"]).first()
        if existing_event:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Event with this slug already exists"
            )

    for field, value in update_data.items():
        setattr(event, field, value)

    event.updated_at = datetime.utcnow()
    record_audit(db, current_user, "updated", "event", event.id)
    db.commit()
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

    # Increment views
    event.views += 1
    db.commit()

    return event


@router.get("/public/list", response_model=List[EventListItem])
def list_public_events(
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=50),
    category: Optional[str] = None,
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

    # Order by featured first, then by event date
    query = query.order_by(Event.is_featured.desc(), Event.event_date.desc())

    # Pagination
    events_list = query.offset(skip).limit(limit).all()

    return events_list


@router.get("/public/{event_id}", response_model=EventResponse)
def get_public_event_by_id(
    event_id: int,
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

    # Increment views
    event.views += 1
    db.commit()

    return event
