from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List
from src.config.database import get_db
from src.utils.audit import record_audit
from src.models.partner import Partner
from src.schemas.partner import PartnerCreate, PartnerUpdate, PartnerResponse
from src.utils.dependencies import require_admin
from datetime import datetime

router = APIRouter(prefix="/api/admin/partners", tags=["partners"])


@router.get("/public", response_model=List[PartnerResponse])
def list_partners_public(db: Session = Depends(get_db)):
    """Public endpoint - get all active partners"""
    return db.query(Partner).filter(
        Partner.is_active == True
    ).order_by(Partner.order, Partner.created_at.desc()).all()


@router.get("", response_model=List[PartnerResponse])
def list_partners(
    search: str | None = Query(None, max_length=120),
    skip: int = Query(0, ge=0),
    limit: int | None = Query(None, ge=1, le=100),
    sort: str = Query("default", pattern="^(default|newest|oldest)$"),
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin list; optional limit keeps previous unpaged callers compatible."""
    query = db.query(Partner)
    if search and search.strip():
        term = search.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        query = query.filter(Partner.title.ilike(f'%{term}%', escape='\\'))
    ordering = {"default": (Partner.order, Partner.created_at.desc(), Partner.id.desc()),
                "newest": (Partner.created_at.desc(), Partner.id.desc()),
                "oldest": (Partner.created_at.asc(), Partner.id.asc())}
    query = query.order_by(*ordering[sort])
    if skip:
        query = query.offset(skip)
    if limit is not None:
        query = query.limit(limit)
    return query.all()


@router.get("/{partner_id}", response_model=PartnerResponse)
def get_partner(
    partner_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - get single partner by ID"""
    partner = db.query(Partner).filter(Partner.id == partner_id).first()

    if not partner:
        raise HTTPException(status_code=404, detail="Partner not found")

    return partner


@router.post("", response_model=PartnerResponse, status_code=status.HTTP_201_CREATED)
def create_partner(
    partner: PartnerCreate,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - create new partner"""
    db_partner = Partner(**partner.model_dump())
    db.add(db_partner)
    db.flush()
    record_audit(db, current_user, "created", "partner", db_partner.id)
    db.commit()
    db.refresh(db_partner)

    return db_partner


@router.put("/{partner_id}", response_model=PartnerResponse)
def update_partner(
    partner_id: int,
    partner: PartnerUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - update partner"""
    db_partner = db.query(Partner).filter(Partner.id == partner_id).first()

    if not db_partner:
        raise HTTPException(status_code=404, detail="Partner not found")

    update_data = partner.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_partner, field, value)

    db_partner.updated_at = datetime.utcnow()
    record_audit(db, current_user, "updated", "partner", db_partner.id)
    db.commit()
    db.refresh(db_partner)

    return db_partner


@router.delete("/{partner_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_partner(
    partner_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - soft delete partner"""
    db_partner = db.query(Partner).filter(Partner.id == partner_id).first()

    if not db_partner:
        raise HTTPException(status_code=404, detail="Partner not found")

    db_partner.is_active = False
    record_audit(db, current_user, "archived", "partner", db_partner.id)
    db.commit()

    return None
