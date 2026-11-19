from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List, Optional
from src.config.database import get_db
from src.utils.audit import record_audit
from src.utils.cms_slugs import canonical_slug
from src.models.program import Program
from src.schemas.program import ProgramCreate, ProgramUpdate, ProgramResponse
from src.utils.dependencies import require_admin
from datetime import datetime

router = APIRouter(prefix="/api/admin/programs", tags=["programs"])


@router.get("/public", response_model=List[ProgramResponse])
def list_programs_public(
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Public endpoint - get all active published programs, optionally filtered by category"""
    query = db.query(Program).filter(
        Program.is_active == True,
        Program.is_published == True
    )

    if category:
        query = query.filter(Program.category == category)

    return query.order_by(Program.order, Program.created_at.desc()).all()


@router.get("/public/{slug}", response_model=ProgramResponse)
def get_program_by_slug_public(slug: str, db: Session = Depends(get_db)):
    """Public endpoint - get single program by slug"""
    program = db.query(Program).filter(
        Program.slug == slug,
        Program.is_active == True,
        Program.is_published == True
    ).first()

    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    return program


@router.get("", response_model=List[ProgramResponse])
def list_programs(
    category: Optional[str] = None,
    search: Optional[str] = Query(None, max_length=120),
    skip: int = Query(0, ge=0),
    limit: Optional[int] = Query(None, ge=1, le=100),
    sort: str = Query("default", pattern="^(default|newest|oldest)$"),
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin list; optional paging preserves existing callers' unpaged contract."""
    query = db.query(Program)
    if category:
        query = query.filter(Program.category == category)
    if search and search.strip():
        term = search.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        query = query.filter(Program.title.ilike(f'%{term}%', escape='\\'))
    ordering = {"default": (Program.order, Program.created_at.desc(), Program.id.desc()),
                "newest": (Program.created_at.desc(), Program.id.desc()),
                "oldest": (Program.created_at.asc(), Program.id.asc())}
    query = query.order_by(*ordering[sort])
    if skip:
        query = query.offset(skip)
    if limit is not None:
        query = query.limit(limit)
    return query.all()


@router.get("/{program_id}", response_model=ProgramResponse)
def get_program(
    program_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - get single program by ID"""
    program = db.query(Program).filter(Program.id == program_id).first()

    if not program:
        raise HTTPException(status_code=404, detail="Program not found")

    return program


@router.post("", response_model=ProgramResponse, status_code=status.HTTP_201_CREATED)
def create_program(
    program: ProgramCreate,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Create a program with a unique URL, including against archived records."""
    data = program.model_dump()
    data["slug"] = canonical_slug(program.title, program.slug)
    slug = data["slug"]
    if db.query(Program).filter(Program.slug == slug).first():
        raise HTTPException(status_code=409, detail="Program with this slug already exists")

    try:
        db_program = Program(**data)
        db.add(db_program)
        db.flush()
        record_audit(db, current_user, "created", "program", db_program.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.query(Program).filter(Program.slug == slug).first():
            raise HTTPException(status_code=409, detail="Program with this slug already exists")
        raise
    db.refresh(db_program)
    return db_program


@router.put("/{program_id}", response_model=ProgramResponse)
def update_program(
    program_id: int,
    program: ProgramUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Update the program without converting duplicate slugs into HTTP 500."""
    db_program = db.query(Program).filter(Program.id == program_id).first()
    if not db_program:
        raise HTTPException(status_code=404, detail="Program not found")

    update_data = program.model_dump(exclude_unset=True)
    if "slug" in update_data:
        if update_data["slug"] is None:
            raise HTTPException(status_code=422, detail="Slug cannot be null")
        update_data["slug"] = canonical_slug(db_program.title, update_data["slug"])

    candidate_slug = update_data.get("slug", db_program.slug)
    if candidate_slug != db_program.slug and db.query(Program).filter(
        Program.slug == candidate_slug
    ).first():
        raise HTTPException(status_code=409, detail="Program with this slug already exists")

    try:
        for field, value in update_data.items():
            setattr(db_program, field, value)
        db_program.updated_at = datetime.utcnow()
        record_audit(db, current_user, "updated", "program", db_program.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.query(Program).filter(
            Program.slug == candidate_slug, Program.id != program_id
        ).first():
            raise HTTPException(status_code=409, detail="Program with this slug already exists")
        raise
    db.refresh(db_program)
    return db_program


@router.delete("/{program_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_program(
    program_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - soft delete program"""
    db_program = db.query(Program).filter(Program.id == program_id).first()

    if not db_program:
        raise HTTPException(status_code=404, detail="Program not found")

    db_program.is_active = False
    record_audit(db, current_user, "archived", "program", db_program.id)
    db.commit()

    return None
