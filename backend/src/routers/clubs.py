from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from typing import List
from datetime import datetime
import re
from src.config.database import get_db
from src.models.user import User
from src.models.club import Club
from src.models.club_membership import ClubMembership
from src.models.club_moderator import ClubModerator
from src.schemas.club import ClubResponse, ClubMembershipResponse, JoinClubRequest
from src.utils.dependencies import get_current_user, require_student
from src.utils.permissions import has_permission, require_permission
from src.utils.audit import record_audit
from src.utils.cms_directory import active_staff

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


def public_club_details(db: Session, club: Club) -> ClubResponse:
    staff = active_staff(db, club.leader_teacher_id)
    response = ClubResponse.model_validate(club)
    if staff is None:
        return response.model_copy(update={"leader_teacher_id": None})
    return response.model_copy(update={
        "leader_name": staff.full_name, "leader_role": staff.role,
        "leader_email": staff.email, "leader_image": staff.photo,
    })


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
    return public_club_details(db, club)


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
    return public_club_details(db, club)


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


def moderation_scope(db: Session, user: User):
    if has_permission(user.role, "clubs:review"):
        return None
    ids = {club_id for (club_id,) in db.query(ClubModerator.club_id)
           .join(Club, Club.id == ClubModerator.club_id)
           .filter(ClubModerator.user_id == user.id, Club.is_active.is_(True)).all()} if user.role == "student" else set()
    if not ids:
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    return ids


@router.get("/moderation/scope")
def managed_clubs(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    query = db.query(Club.id, Club.name).filter(Club.is_active.is_(True))
    scope = moderation_scope(db, current_user)
    if scope is not None:
        query = query.filter(Club.id.in_(scope))
    return [{"id": club.id, "name": club.name} for club in query.order_by(Club.name).all()]


@router.get("/my/decisions")
def my_decisions(db: Session = Depends(get_db), current_user: User = Depends(require_student)):
    rows = db.query(ClubMembership, Club.name).join(Club, Club.id == ClubMembership.club_id).filter(
        ClubMembership.user_id == current_user.id,
        ClubMembership.status.in_(("active", "pending", "rejected", "removed", "left", "club_closed")),
    ).order_by(ClubMembership.id.desc()).all()
    decisions = {}
    for row, name in rows:
        decisions.setdefault(row.club_id, {
            "club_id": row.club_id, "club_name": name, "status": row.status,
        })
    return [row for row in decisions.values() if row["status"] not in {"pending", "left"}]


@router.get("/moderation/{club_id}/members")
def list_members(club_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    scope = moderation_scope(db, current_user)
    if scope is not None and club_id not in scope:
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    rows = db.query(ClubMembership, User.full_name).join(User, User.id == ClubMembership.user_id).filter(
        ClubMembership.club_id == club_id, ClubMembership.status == "active",
    ).order_by(User.full_name, ClubMembership.id).all()
    return [{"id": row.id, "student_name": name} for row, name in rows]


@router.delete("/moderation/{club_id}/members/{membership_id}", status_code=204)
def remove_member(club_id: int, membership_id: int, db: Session = Depends(get_db),
                  current_user: User = Depends(get_current_user)):
    scope = moderation_scope(db, current_user)
    if scope is not None and club_id not in scope:
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    changed = db.query(ClubMembership).filter(
        ClubMembership.id == membership_id, ClubMembership.club_id == club_id,
        ClubMembership.status == "active",
    ).update({"status": "removed", "left_at": datetime.utcnow()}, synchronize_session=False)
    if not changed:
        raise HTTPException(status_code=404, detail="Membership not found")
    record_audit(db, current_user, "club_member_removed", "club_membership", membership_id)
    db.commit()


@router.get("/moderation/{club_id}/moderators")
def list_moderators(club_id: int, db: Session = Depends(get_db),
                    current_user: User = Depends(require_permission("clubs:manage"))):
    rows = db.query(User.id, User.full_name).join(ClubModerator, ClubModerator.user_id == User.id).filter(
        ClubModerator.club_id == club_id).order_by(User.full_name).all()
    return [{"id": row.id, "name": row.full_name} for row in rows]


@router.put("/moderation/{club_id}/moderators/{user_id}", status_code=204)
def add_moderator(club_id: int, user_id: int, db: Session = Depends(get_db),
                  current_user: User = Depends(require_permission("clubs:manage"))):
    if not db.get(Club, club_id):
        raise HTTPException(status_code=404, detail="Club not found")
    student = db.get(User, user_id)
    if not student or student.role != "student" or not student.is_active:
        raise HTTPException(status_code=422, detail="Select an active student")
    if db.get(ClubModerator, (club_id, user_id)) is None:
        db.add(ClubModerator(club_id=club_id, user_id=user_id))
        record_audit(db, current_user, "club_moderator_added", "club", club_id)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            if db.get(ClubModerator, (club_id, user_id)) is None:
                raise HTTPException(status_code=409, detail="Club or student changed") from None


@router.delete("/moderation/{club_id}/moderators/{user_id}", status_code=204)
def remove_moderator(club_id: int, user_id: int, db: Session = Depends(get_db),
                     current_user: User = Depends(require_permission("clubs:manage"))):
    row = db.get(ClubModerator, (club_id, user_id))
    if row:
        db.delete(row)
        record_audit(db, current_user, "club_moderator_removed", "club", club_id)
        db.commit()


@router.get("/admin/applications", response_model=List[ClubMembershipResponse])
def list_pending_applications(
    club_id: int | None = None,
    history: bool = False,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    scope = moderation_scope(db, current_user)
    query = db.query(ClubMembership, Club.name, User.full_name).join(
        Club, Club.id == ClubMembership.club_id,
    ).join(User, User.id == ClubMembership.user_id)
    if history:
        query = query.filter(ClubMembership.status.in_(("active", "rejected", "removed", "club_closed")))
    else:
        query = query.filter(ClubMembership.status == "pending", Club.is_active.is_(True))
    if club_id is not None:
        query = query.filter(ClubMembership.club_id == club_id)
    if scope is not None:
        query = query.filter(ClubMembership.club_id.in_(scope))
    ordering = ClubMembership.id.desc() if history else ClubMembership.id.asc()
    return [{
        "id": row.id, "club_id": row.club_id, "club_name": club_name,
        "user_id": row.user_id, "student_name": student_name, "status": row.status,
        "joined_at": row.joined_at, "contact": row.contact,
    } for row, club_name, student_name in query.order_by(ordering).offset(skip).limit(limit).all()]


@router.post("/admin/applications/{application_id}/{decision}", response_model=ClubMembershipResponse)
def review_club_application(
    application_id: int,
    decision: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Approve or reject a pending application; transition is server-validated."""
    if decision not in ("approve", "reject"):
        raise HTTPException(status_code=422, detail="Decision must be approve or reject")
    scope = moderation_scope(db, current_user)
    query = db.query(ClubMembership).filter(
        ClubMembership.id == application_id, ClubMembership.status == "pending",
    )
    if scope is not None:
        query = query.filter(ClubMembership.club_id.in_(scope))
    application = query.first()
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
