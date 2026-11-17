"""Private student resume CRUD and administrator review.

No endpoint exposes resume contents to unauthenticated visitors or employers.
"""
from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from src.config.database import get_db
from src.models.resume import Resume
from src.models.user import User
from src.schemas.resume import ResumePayload, ResumeResponse, ResumeReviewRequest
from src.utils.dependencies import require_student
from src.utils.permissions import require_permission
from src.utils.audit import record_audit

router = APIRouter(prefix="/api/students/resume", tags=["Student resumes"])
moderation_router = APIRouter(prefix="/api/admin/resumes", tags=["Resume moderation"])


@router.get("", response_model=Optional[ResumeResponse])
def get_my_resume(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    return db.query(Resume).filter(Resume.user_id == current_user.id).first()


@router.put("", response_model=ResumeResponse)
def save_my_resume(
    payload: ResumePayload,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    data = payload.model_dump()
    for key in ("linkedin", "github"):
        data[key] = str(data[key]) if data[key] is not None else None

    record = db.query(Resume).filter(
        Resume.user_id == current_user.id
    ).with_for_update().first()
    if record is None:
        record = Resume(user_id=current_user.id, **data)
        db.add(record)
    else:
        for field, value in data.items():
            setattr(record, field, value)

    # Editing an approved/rejected resume always requires a new review.
    record.status = "pending"
    record.reviewer_id = None
    record.review_note = None
    record.updated_at = datetime.utcnow()
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Resume changed concurrently; reload and retry") from None
    db.refresh(record)
    return record


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def withdraw_my_resume(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    record = db.query(Resume).filter(
        Resume.user_id == current_user.id
    ).with_for_update().first()
    if record is None or record.status == "withdrawn":
        raise HTTPException(status_code=404, detail="Submitted resume not found")
    record.status = "withdrawn"
    record.consent_to_publish = False
    record.updated_at = datetime.utcnow()
    db.commit()


@moderation_router.get("", response_model=List[ResumeResponse])
def list_resumes_for_moderation(
    review_status: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(200, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission('resumes:review')),
):
    query = db.query(Resume)
    if review_status is not None:
        if review_status not in {"pending", "approved", "rejected", "withdrawn"}:
            raise HTTPException(status_code=422, detail="Invalid review_status")
        query = query.filter(Resume.status == review_status)
    return query.order_by(Resume.id).offset(skip).limit(limit).all()


@moderation_router.post("/{resume_id}/review", response_model=ResumeResponse)
def review_resume(
    resume_id: int,
    payload: ResumeReviewRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission('resumes:review')),
):
    record = db.query(Resume).filter(
        Resume.id == resume_id
    ).with_for_update().first()
    if record is None or record.status != "pending":
        raise HTTPException(status_code=404, detail="Pending resume not found")
    record.status = "approved" if payload.decision == "approve" else "rejected"
    record.reviewer_id = current_user.id
    record.review_note = payload.review_note
    record.updated_at = datetime.utcnow()
    record_audit(db, current_user, f"resume_{record.status}", "resume", record.id)
    db.commit()
    db.refresh(record)
    return record
