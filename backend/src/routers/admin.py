from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from src.config.database import get_db
from src.models.user import User
from src.models.club import Club
from src.schemas.admin import (
    UserCreateAdmin,
    UserUpdateAdmin,
    UserListResponse,
    ClubCreateAdmin,
    ClubUpdateAdmin
)
from src.schemas.club import ClubResponse
from src.utils.auth import get_password_hash
from src.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/admin", tags=["Admin"])


def require_admin(current_user: User = Depends(get_current_user)):
    """
    Dependency to check if user is admin
    """
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user


@router.post("/users", response_model=UserListResponse)
def create_user(
    user_data: UserCreateAdmin,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Create a new user (admin only)
    """
    # Check if user already exists
    existing_user = db.query(User).filter(User.email == user_data.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email already exists"
        )

    # Create new user
    new_user = User(
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        full_name=user_data.full_name,
        short_name=user_data.short_name,
        role=user_data.role,
        course=user_data.course,
        group=user_data.group,
        direction=user_data.direction,
        is_active=user_data.is_active
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


@router.get("/users", response_model=List[UserListResponse])
def list_users(
    skip: int = 0,
    limit: int = 100,
    role: str = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List all users with optional filtering (admin only)
    """
    query = db.query(User)

    if role:
        query = query.filter(User.role == role)

    users = query.offset(skip).limit(limit).all()
    return users


@router.get("/users/{user_id}", response_model=UserListResponse)
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get user by ID (admin only)
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    return user


@router.put("/users/{user_id}", response_model=UserListResponse)
def update_user(
    user_id: int,
    user_data: UserUpdateAdmin,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Update user information (admin only)
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    # Update only provided fields
    update_data = user_data.model_dump(exclude_unset=True)

    # Check if email is being changed and if it's already taken
    if "email" in update_data and update_data["email"] != user.email:
        existing_user = db.query(User).filter(User.email == update_data["email"]).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User with this email already exists"
            )

    for field, value in update_data.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)

    return user


@router.delete("/users/{user_id}")
def deactivate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Deactivate user (admin only)
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    # Prevent admin from deactivating themselves
    if user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot deactivate your own account"
        )

    user.is_active = False
    db.commit()

    return {"message": "User deactivated successfully"}


# ==================== CLUB MANAGEMENT ====================

@router.post("/clubs", response_model=ClubResponse)
def create_club(
    club_data: ClubCreateAdmin,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Create a new club (admin only)
    """
    # Check if club already exists
    existing_club = db.query(Club).filter(Club.name == club_data.name).first()
    if existing_club:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Club with this name already exists"
        )

    # Create new club
    new_club = Club(
        name=club_data.name,
        description=club_data.description,
        category=club_data.category,
        is_active=club_data.is_active
    )

    db.add(new_club)
    db.commit()
    db.refresh(new_club)

    return new_club


@router.get("/clubs", response_model=List[ClubResponse])
def list_all_clubs(
    skip: int = 0,
    limit: int = 100,
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List all clubs including inactive ones (admin only)
    """
    query = db.query(Club)

    if not include_inactive:
        query = query.filter(Club.is_active == True)

    clubs = query.offset(skip).limit(limit).all()
    return clubs


@router.put("/clubs/{club_id}", response_model=ClubResponse)
def update_club(
    club_id: int,
    club_data: ClubUpdateAdmin,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Update club information (admin only)
    """
    club = db.query(Club).filter(Club.id == club_id).first()
    if not club:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Club not found"
        )

    # Update only provided fields
    update_data = club_data.model_dump(exclude_unset=True)

    # Check if name is being changed and if it's already taken
    if "name" in update_data and update_data["name"] != club.name:
        existing_club = db.query(Club).filter(Club.name == update_data["name"]).first()
        if existing_club:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Club with this name already exists"
            )

    for field, value in update_data.items():
        setattr(club, field, value)

    db.commit()
    db.refresh(club)

    return club


@router.delete("/clubs/{club_id}")
def deactivate_club(
    club_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Deactivate club (admin only)
    """
    club = db.query(Club).filter(Club.id == club_id).first()
    if not club:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Club not found"
        )

    club.is_active = False
    db.commit()

    return {"message": "Club deactivated successfully"}
