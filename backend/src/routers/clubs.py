from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List
from datetime import datetime
import re
from src.config.database import get_db
from src.models.user import User
from src.models.club import Club
from src.models.club_membership import ClubMembership
from src.schemas.club import ClubResponse, ClubMembershipResponse, JoinClubRequest
from src.utils.dependencies import require_student
from src.utils.permissions import require_permission
from src.utils.audit import record_audit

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
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db)
):
    """
    Get current student's club memberships
    """
    memberships = db.query(ClubMembership).join(
        Club, Club.id == ClubMembership.club_id,
    ).filter(
        ClubMembership.user_id == current_user.id,
        ClubMembership.status.in_(("active", "pending")),
        Club.is_active.is_(True),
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
                "joined_at": membership.joined_at,
                "contact": membership.contact
            })

    return result


@router.get("/slug/{slug}", response_model=ClubResponse)
def get_club_by_slug(slug: str, db: Session = Depends(get_db)):
    """
    Get single club by slug
    """
    # An archived club must not remain accessible via its old direct URL.
    club = db.query(Club).filter(Club.slug == slug, Club.is_active == True).first()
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
    club = db.query(Club).filter(Club.id == club_id, Club.is_active == True).first()
    if not club:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Club not found"
        )
    return club


@router.post("/join", response_model=ClubMembershipResponse)
def join_club(
    join_data: JoinClubRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db)
):
    """
    Join a club
    """
    # Check if club exists
    club = db.query(Club).filter(Club.id == join_data.club_id).with_for_update().first()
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

    # Club applications require review. Existing active members cannot reapply.
    contact = (join_data.contact or "").strip()
    if contact and not (
        re.fullmatch(r"@[A-Za-z0-9_]{3,32}", contact)
        or re.fullmatch(r"\+996[0-9]{9}", contact)
    ):
        raise HTTPException(status_code=422, detail="Invalid club application contact")

    existing_membership = db.query(ClubMembership).filter(
        ClubMembership.user_id == current_user.id,
        ClubMembership.club_id == join_data.club_id,
        ClubMembership.status.in_(("active", "pending"))
    ).first()

    if existing_membership:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An active membership or pending application already exists"
        )

    membership = ClubMembership(
        user_id=current_user.id,
        club_id=join_data.club_id,
        contact=contact or None,
        status="pending"
    )

    db.add(membership)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An active membership or pending application already exists") from None
    db.refresh(membership)

    return {
        "id": membership.id,
        "club_id": club.id,
        "club_name": club.name,
        "status": membership.status,
        "joined_at": membership.joined_at,
        "contact": membership.contact
    }



@router.delete("/applications/{club_id}", status_code=status.HTTP_204_NO_CONTENT)
def cancel_club_application(
    club_id: int,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    """Students may cancel only their own pending application."""
    updated = db.query(ClubMembership).filter(
        ClubMembership.user_id == current_user.id,
        ClubMembership.club_id == club_id,
        ClubMembership.status == "pending",
    ).update({"status": "left", "left_at": datetime.utcnow()}, synchronize_session=False)
    if not updated:
        raise HTTPException(status_code=404, detail="Pending application not found")
    db.commit()


@router.get("/admin/applications", response_model=List[ClubMembershipResponse])
def list_pending_applications(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission('clubs:review')),
):
    """Only administrators may inspect students' pending club applications."""
    rows = db.query(ClubMembership).filter(
        ClubMembership.status == "pending",
    ).order_by(ClubMembership.id).all()
    clubs = {club.id: club.name for club in db.query(Club).all()}
    users = {user.id: user.full_name for user in db.query(User).all()}
    return [{
        "id": row.id,
        "club_id": row.club_id,
        "club_name": clubs.get(row.club_id, ""),
        "user_id": row.user_id,
        "student_name": users.get(row.user_id, ""),
        "status": row.status,
        "joined_at": row.joined_at,
        "contact": row.contact,
    } for row in rows]


@router.post("/admin/applications/{application_id}/{decision}", response_model=ClubMembershipResponse)
def review_club_application(
    application_id: int,
    decision: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission('clubs:review')),
):
    """Approve or reject a pending application; transition is server-validated."""
    if decision not in ("approve", "reject"):
        raise HTTPException(status_code=422, detail="Decision must be approve or reject")
    application = db.query(ClubMembership).filter(
        ClubMembership.id == application_id,
        ClubMembership.status == "pending",
    ).first()
    if application is None:
        raise HTTPException(status_code=404, detail="Pending application not found")
    # Serialize club archiving with decisions and reject orphaned applications.
    club = db.query(Club).filter(Club.id == application.club_id).with_for_update().first()
    if club is None or not club.is_active:
        raise HTTPException(status_code=409, detail="The club is archived")
    next_status = "active" if decision == "approve" else "rejected"
    updated = db.query(ClubMembership).filter(
        ClubMembership.id == application_id,
        ClubMembership.status == "pending",
    ).update({"status": next_status}, synchronize_session=False)
    if updated != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Application already reviewed or cancelled")
    record_audit(db, current_user, f"club_{decision}", "club_application", application.id)
    db.commit()
    db.refresh(application)
    return {
        "id": application.id,
        "club_id": application.club_id,
        "club_name": club.name if club else "",
        "status": application.status,
        "joined_at": application.joined_at,
        "contact": application.contact,
    }


@router.delete("/leave/{club_id}")
def leave_club(
    club_id: int,
    current_user: User = Depends(require_student),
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
