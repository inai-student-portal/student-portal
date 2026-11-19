from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from src.config.database import get_db
from src.utils.audit import record_audit
from src.models.user import User
from src.models.teacher import Teacher
from src.schemas.teacher import TeacherCreate, TeacherUpdate, TeacherResponse, TeacherListItem
from src.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/admin/teachers", tags=["Teachers"])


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


@router.get("", response_model=List[TeacherListItem])
def list_teachers(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=100),
    category: Optional[str] = None,
    search: Optional[str] = Query(None, max_length=120),
    include_inactive: bool = Query(False, description="Admin-only: include archived employees"),
    sort: str = Query("default", pattern="^(default|newest|oldest)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List all teachers with filtering (admin only)
    """
    query = db.query(Teacher)
    if not include_inactive:
        query = query.filter(Teacher.is_active == True)

    # Filter by category
    if category:
        query = query.filter(Teacher.category == category)

    if search and search.strip():
        term = search.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        query = query.filter(Teacher.full_name.ilike(f'%{term}%', escape='\\'))

    # Stable order for reliable pagination.
    ordering = {"default": (Teacher.order.asc(), Teacher.full_name.asc(), Teacher.id.asc()),
                "newest": (Teacher.created_at.desc(), Teacher.id.desc()),
                "oldest": (Teacher.created_at.asc(), Teacher.id.asc())}
    query = query.order_by(*ordering[sort])

    # Pagination
    teachers = query.offset(skip).limit(limit).all()

    return teachers


@router.get("/public", response_model=List[TeacherResponse])
def list_teachers_public(
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Public endpoint to get teachers (for frontend organigram page)
    """
    query = db.query(Teacher).filter(Teacher.is_active == True)

    # Filter by category
    if category:
        query = query.filter(Teacher.category == category)

    # Order by custom order field, then by name
    query = query.order_by(Teacher.order.asc(), Teacher.full_name.asc())

    teachers = query.all()

    return teachers


@router.get("/{teacher_id}", response_model=TeacherResponse)
def get_teacher(
    teacher_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get single teacher by ID (admin only)
    """
    teacher = db.query(Teacher).filter(Teacher.id == teacher_id, Teacher.is_active == True).first()
    if not teacher:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Teacher not found"
        )
    return teacher


@router.post("", response_model=TeacherResponse, status_code=status.HTTP_201_CREATED)
def create_teacher(
    teacher_data: TeacherCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Create new teacher (admin only)
    """
    # Create new teacher
    new_teacher = Teacher(
        full_name=teacher_data.full_name,
        short_name=teacher_data.short_name,
        role=teacher_data.role,
        email=teacher_data.email,
        phone=teacher_data.phone,
        photo=teacher_data.photo,
        academic_title=teacher_data.academic_title,
        degree=teacher_data.degree,
        education=teacher_data.education,
        qualifications=teacher_data.qualifications,
        achievements=teacher_data.achievements,
        category=teacher_data.category,
        order=teacher_data.order
    )

    db.add(new_teacher)
    db.flush()
    record_audit(db, current_user, "created", "teacher", new_teacher.id)
    db.commit()
    db.refresh(new_teacher)

    return new_teacher


@router.put("/{teacher_id}", response_model=TeacherResponse)
def update_teacher(
    teacher_id: int,
    teacher_data: TeacherUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Update teacher (admin only)
    """
    teacher = db.query(Teacher).filter(Teacher.id == teacher_id, Teacher.is_active == True).first()
    if not teacher:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Teacher not found"
        )

    # Update only provided fields
    update_data = teacher_data.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(teacher, field, value)

    teacher.updated_at = datetime.utcnow()
    record_audit(db, current_user, "updated", "teacher", teacher.id)
    db.commit()
    db.refresh(teacher)

    return teacher


@router.post("/{teacher_id}/restore", response_model=TeacherResponse)
def restore_teacher(
    teacher_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Restore an archived staff record. Only admins may use this endpoint."""
    teacher = db.query(Teacher).filter(Teacher.id == teacher_id).first()
    if not teacher:
        raise HTTPException(status_code=404, detail="Teacher not found")
    if not teacher.is_active:
        teacher.is_active = True
        teacher.updated_at = datetime.utcnow()
        record_audit(db, current_user, "restored", "teacher", teacher.id)
        db.commit()
        db.refresh(teacher)
    return teacher


@router.delete("/{teacher_id}")
def delete_teacher(
    teacher_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Delete (soft delete) teacher (admin only)
    """
    teacher = db.query(Teacher).filter(Teacher.id == teacher_id, Teacher.is_active == True).first()
    if not teacher:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Teacher not found"
        )

    # Soft delete
    teacher.is_active = False
    record_audit(db, current_user, "archived", "teacher", teacher.id)
    db.commit()

    return {"message": "Teacher deleted successfully"}
