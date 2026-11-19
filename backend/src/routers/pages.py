from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.exc import IntegrityError
from src.utils.cms_slugs import canonical_slug
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from src.config.database import get_db
from src.utils.audit import record_audit
from src.models.user import User
from src.models.page import Page
from src.schemas.page import PageCreate, PageUpdate, PageResponse, PageListItem
from src.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/admin/pages", tags=["Pages"])


def require_admin(current_user: User = Depends(get_current_user)):
    """
    Dependency to check if user is admin
    """
    if current_user.role not in {"admin", "superadmin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user


@router.get("", response_model=List[PageListItem])
def list_pages(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    is_published: Optional[bool] = None,
    template_type: Optional[str] = None,
    search: Optional[str] = Query(None, max_length=120),
    sort: str = Query("default", pattern="^(default|newest|oldest)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List all pages with filtering (admin only)
    """
    query = db.query(Page).filter(Page.is_active == True)

    # Filter by published status
    if is_published is not None:
        query = query.filter(Page.is_published == is_published)

    # Filter by template type
    if template_type:
        query = query.filter(Page.template_type == template_type)

    if search and search.strip():
        term = search.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        query = query.filter(Page.title.ilike(f'%{term}%', escape='\\'))

    # Stable order for offset pagination.
    ordering = {"default": (Page.created_at.desc(), Page.id.desc()),
                "newest": (Page.created_at.desc(), Page.id.desc()),
                "oldest": (Page.created_at.asc(), Page.id.asc())}
    query = query.order_by(*ordering[sort])

    # Pagination
    pages = query.offset(skip).limit(limit).all()

    return pages


@router.get("/{page_id}", response_model=PageResponse)
def get_page(
    page_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get single page by ID (admin only)
    """
    page = db.query(Page).filter(Page.id == page_id, Page.is_active == True).first()
    if not page:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Page not found"
        )
    return page


@router.post("", response_model=PageResponse, status_code=status.HTTP_201_CREATED)
def create_page(
    page_data: PageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Create new page (admin only)
    """
    # Resolve the actual slug before checking uniqueness (including archived rows).
    slug = canonical_slug(page_data.title, page_data.slug)
    if db.query(Page).filter(Page.slug == slug).first():
        raise HTTPException(status_code=409, detail="Page with this slug already exists")

    # Create new page
    new_page = Page(
        title=page_data.title,
        slug=slug,
        content=page_data.content,
        content_blocks=page_data.content_blocks,
        template_type=page_data.template_type,
        show_in_menu=page_data.show_in_menu,
        menu_location=page_data.menu_location,
        menu_order=page_data.menu_order,
        meta_title=page_data.meta_title,
        meta_description=page_data.meta_description,
        meta_keywords=page_data.meta_keywords,
        is_published=page_data.is_published,
        author_id=current_user.id
    )

    try:
        db.add(new_page)
        db.flush()
        record_audit(db, current_user, "created", "page", new_page.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        # Another transaction may have claimed this unique slug after the pre-check.
        if db.query(Page).filter(Page.slug == slug).first():
            raise HTTPException(status_code=409, detail="Page with this slug already exists")
        raise
    db.refresh(new_page)

    return new_page


@router.put("/{page_id}", response_model=PageResponse)
def update_page(
    page_id: int,
    page_data: PageUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Update page (admin only)
    """
    page = db.query(Page).filter(Page.id == page_id, Page.is_active == True).first()
    if not page:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Page not found"
        )

    # Update only provided fields
    update_data = page_data.model_dump(exclude_unset=True)

    if "slug" in update_data:
        if update_data["slug"] is None:
            raise HTTPException(status_code=422, detail="Slug cannot be null")
        update_data["slug"] = canonical_slug(page.title, update_data["slug"])

    candidate_slug = update_data.get("slug", page.slug)
    if candidate_slug != page.slug and db.query(Page).filter(
        Page.slug == candidate_slug
    ).first():
        raise HTTPException(status_code=409, detail="Page with this slug already exists")

    try:
        for field, value in update_data.items():
            setattr(page, field, value)
        page.updated_at = datetime.utcnow()
        record_audit(db, current_user, "updated", "page", page.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.query(Page).filter(
            Page.slug == candidate_slug, Page.id != page_id
        ).first():
            raise HTTPException(status_code=409, detail="Page with this slug already exists")
        raise
    db.refresh(page)

    return page


@router.delete("/{page_id}")
def delete_page(
    page_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Delete (soft delete) page (admin only)
    """
    page = db.query(Page).filter(Page.id == page_id, Page.is_active == True).first()
    if not page:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Page not found"
        )

    # Soft delete
    page.is_active = False
    record_audit(db, current_user, "archived", "page", page.id)
    db.commit()

    return {"message": "Page deleted successfully"}


@router.get("/slug/{slug}", response_model=PageResponse)
def get_page_by_slug(
    slug: str,
    db: Session = Depends(get_db)
):
    """
    Get page by slug (public endpoint for frontend)
    """
    page = db.query(Page).filter(
        Page.slug == slug,
        Page.is_active == True,
        Page.is_published == True
    ).first()

    if not page:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Page not found"
        )

    return page


@router.get("/menu/all", response_model=List[PageResponse])
def get_menu_pages(db: Session = Depends(get_db)):
    """
    Get all pages that should be shown in menu (public endpoint)
    """
    pages = db.query(Page).filter(
        Page.is_active == True,
        Page.is_published == True,
        Page.show_in_menu == True
    ).order_by(Page.menu_order, Page.title).all()

    return pages
