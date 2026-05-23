from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from src.config.database import get_db
from src.models.user import User
from src.models.club import Club
from src.models.club_membership import ClubMembership
from src.schemas.club import ClubResponse, ClubMembershipResponse, JoinClubRequest
from src.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/clubs", tags=["Clubs"])


@router.get("", response_model=List[ClubResponse])
def get_all_clubs(db: Session = Depends(get_db)):
    """
    Get list of all active clubs
    """
    clubs = db.query(Club).filter(Club.is_active == True).all()
    return clubs


@router.get("/my-clubs", response_model=List[ClubMembershipResponse])
def get_my_clubs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get current student's club memberships
    """
    memberships = db.query(ClubMembership).filter(
        ClubMembership.user_id == current_user.id,
        ClubMembership.status == "active"
    ).all()

    result = []
    for membership in memberships:
        club = db.query(Club).filter(Club.id == membership.club_id).first()
        if club:
            result.append({
                "id": membership.id,
                "club_id": club.id,
                "club_name": club.name,
                "status": membership.status,
                "joined_at": membership.joined_at
            })

    return result


@router.get("/slug/{slug}", response_model=ClubResponse)
def get_club_by_slug(slug: str, db: Session = Depends(get_db)):
    """
    Get single club by slug
    """
    club = db.query(Club).filter(Club.slug == slug).first()
    if not club:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Club not found"
        )
    return club


@router.get("/{club_id}", response_model=ClubResponse)
def get_club_by_id(club_id: int, db: Session = Depends(get_db)):
    """
    Get single club by ID
    """
    club = db.query(Club).filter(Club.id == club_id).first()
    if not club:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Club not found"
        )
    return club


@router.get("/my-clubs", response_model=List[ClubMembershipResponse])
def get_my_clubs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get current student's club memberships
    """
    memberships = db.query(ClubMembership).filter(
        ClubMembership.user_id == current_user.id,
        ClubMembership.status == "active"
    ).all()

    result = []
    for membership in memberships:
        club = db.query(Club).filter(Club.id == membership.club_id).first()
        if club:
            result.append({
                "id": membership.id,
                "club_id": club.id,
                "club_name": club.name,
                "status": membership.status,
                "joined_at": membership.joined_at
            })

    return result


@router.post("/join", response_model=ClubMembershipResponse)
def join_club(
    join_data: JoinClubRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Join a club
    """
    # Check if club exists
    club = db.query(Club).filter(Club.id == join_data.club_id).first()
    if not club:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Club not found"
        )

    if not club.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Club is not active"
        )

    # Check if already a member
    existing_membership = db.query(ClubMembership).filter(
        ClubMembership.user_id == current_user.id,
        ClubMembership.club_id == join_data.club_id,
        ClubMembership.status == "active"
    ).first()

    if existing_membership:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Already a member of this club"
        )

    # Create membership
    membership = ClubMembership(
        user_id=current_user.id,
        club_id=join_data.club_id,
        status="active"
    )

    db.add(membership)
    db.commit()
    db.refresh(membership)

    return {
        "id": membership.id,
        "club_id": club.id,
        "club_name": club.name,
        "status": membership.status,
        "joined_at": membership.joined_at
    }


@router.delete("/leave/{club_id}")
def leave_club(
    club_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Leave a club
    """
    # Find active membership
    membership = db.query(ClubMembership).filter(
        ClubMembership.user_id == current_user.id,
        ClubMembership.club_id == club_id,
        ClubMembership.status == "active"
    ).first()

    if not membership:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Membership not found or already left"
        )

    # Update membership status
    membership.status = "left"
    membership.left_at = datetime.utcnow()

    db.commit()

    return {"message": "Successfully left the club"}
