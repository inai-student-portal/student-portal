from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from src.config.database import get_db
from src.models.user import User
from src.schemas.profile import ProfileResponse, ProfileUpdateRequest
from src.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/students", tags=["Student Profile"])


@router.get("/profile", response_model=ProfileResponse)
def get_student_profile(current_user: User = Depends(get_current_user)):
    """
    Get current student's profile information
    """
    return current_user


@router.put("/profile", response_model=ProfileResponse)
def update_student_profile(
    profile_data: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update current student's profile information
    """
    # Update only provided fields
    if profile_data.full_name is not None:
        current_user.full_name = profile_data.full_name

    if profile_data.short_name is not None:
        current_user.short_name = profile_data.short_name

    if profile_data.course is not None:
        current_user.course = profile_data.course

    if profile_data.group is not None:
        current_user.group = profile_data.group

    if profile_data.direction is not None:
        current_user.direction = profile_data.direction

    db.commit()
    db.refresh(current_user)

    return current_user
