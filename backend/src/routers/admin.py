from fastapi import APIRouter, Depends, HTTPException, status, Request, Response, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from datetime import datetime
from typing import List, Literal
from pydantic import BaseModel, Field
from src.config.database import get_db
from src.models.user import User
from src.models.program import Program
from src.models.resume import Resume
from src.models.club_moderator import ClubModerator
from src.models.audit_log import AuditLog
from src.models.club import Club
from src.models.club_membership import ClubMembership
from src.schemas.admin import (
    UserCreateAdmin,
    UserUpdateAdmin,
    UserPasswordResetAdmin,
    UserListResponse,
    ClubCreateAdmin,
    ClubUpdateAdmin
)
from src.schemas.club import ClubResponse
from src.utils.auth import get_password_hash, verify_password
from src.utils.dependencies import get_current_user
from src.utils.permissions import PRIVILEGED_ROLES, has_permission
from src.utils.html_sanitizer import sanitize_cms_html
from src.utils.login_throttle import keys_for, enforce_login_limit, remember_failure
from src.utils.audit import record_audit
from src.utils.cms_slugs import canonical_slug
from src.utils.cms_directory import validate_staff

router = APIRouter(prefix="/api/admin", tags=["Admin"])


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


@router.get("/academic-directions", response_model=List[str])
def academic_directions(db: Session = Depends(get_db), current_user: User = Depends(require_admin)):
    rows = db.query(Program.title).filter(Program.is_active.is_(True)).order_by(Program.title).all()
    return list(dict.fromkeys(title for (title,) in rows))


def validate_direction(db: Session, value: str | None) -> str | None:
    if not value or not value.strip():
        return None
    title = value.strip()
    # Python casefold also works for Cyrillic when using the SQLite dev database.
    match = next((name for (name,) in db.query(Program.title)
                  .filter(Program.is_active.is_(True)).all() if name.casefold() == title.casefold()), None)
    if match is None:
        raise HTTPException(status_code=422, detail="Выберите направление из списка учебных программ.")
    return match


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

    # Only an existing superadmin can assign an administrative/editor role.
    if user_data.role in PRIVILEGED_ROLES and current_user.role != "superadmin":
        raise HTTPException(status_code=403, detail="Only superadmin can assign privileged roles")

    # Create new user
    new_user = User(
        email=user_data.email,
        hashed_password=get_password_hash(user_data.password),
        # An operator knows the issued credential. The owner must choose their
        # own password before any authenticated functionality becomes available.
        must_change_password=True,
        full_name=user_data.full_name,
        short_name=user_data.short_name,
        role=user_data.role,
        course=user_data.course,
        group=user_data.group,
        direction=validate_direction(db, user_data.direction),
        is_active=user_data.is_active
    )

    try:
        db.add(new_user)
        db.flush()
        record_audit(db, current_user, "user_created", "user", new_user.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="User with this email already exists") from None
    db.refresh(new_user)

    return new_user


@router.get("/users", response_model=List[UserListResponse])
def list_users(
    skip: int = 0,
    limit: int = 100,
    role: str = None,
    is_active: bool | None = None,
    group: str | None = None,
    direction: str | None = None,
    search: str = None,
    sort: Literal["default", "newest", "oldest"] = "default",
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List users with server-side role and name/email filtering (admin only)
    """
    query = db.query(User)

    if is_active is not None:
        query = query.filter(User.is_active.is_(is_active))
    if group and group.strip():
        query = query.filter(User.group.icontains(group.strip()[:120], autoescape=True))
    if direction and direction.strip():
        query = query.filter(User.direction.icontains(direction.strip()[:120], autoescape=True))
    if role:
        query = query.filter(User.role == role)

    if search and search.strip():
        # Escape SQL wildcard characters so a search is interpreted literally.
        term = search.strip()[:200].replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        pattern = f'%{term}%'
        query = query.filter(or_(
            User.full_name.ilike(pattern, escape='\\'),
            User.email.ilike(pattern, escape='\\'),
        ))

    # Stable ordering is required for reliable offset pagination.
    ordering = {"default": (User.id,), "newest": (User.created_at.desc(), User.id.desc()),
                "oldest": (User.created_at.asc(), User.id.asc())}
    users = query.order_by(*ordering[sort]).offset(skip).limit(limit).all()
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

    # A regular admin must not edit privileged users (even their is_active).
    if user.role in PRIVILEGED_ROLES and current_user.role != "superadmin":
        raise HTTPException(status_code=403, detail="Privileged user management requires superadmin")
    # Do not allow changing your own role or deactivating yourself.
    if user.id == current_user.id and (
        (user_data.role is not None and user_data.role != user.role)
        or user_data.is_active is False
    ):
        raise HTTPException(status_code=403, detail="Cannot change your own privilege level or deactivate yourself")
    if user_data.role in PRIVILEGED_ROLES and current_user.role != "superadmin":
        raise HTTPException(status_code=403, detail="Only superadmin can assign privileged roles")

    if user_data.role == "teacher" and user.role != "teacher":
        raise HTTPException(status_code=422, detail="Teacher account role is no longer assignable")

    # Update only provided fields
    update_data = user_data.model_dump(exclude_unset=True)

    if "direction" in update_data and update_data["direction"] != user.direction:
        update_data["direction"] = validate_direction(db, update_data["direction"])

    # Check if email is being changed and if it's already taken
    if "email" in update_data and update_data["email"] != user.email:
        existing_user = db.query(User).filter(User.email == update_data["email"]).first()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User with this email already exists"
            )

    access_changed = any(key in update_data and update_data[key] != getattr(user, key)
                         for key in ("role", "is_active"))
    for field, value in update_data.items():
        setattr(user, field, value)

    if update_data:
        # Invalidate sessions on role changes or deactivation.
        if access_changed:
            user.auth_version += 1
        record_audit(db, current_user, "user_updated", "user", user.id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if "email" in update_data and db.query(User).filter(
            User.email == update_data["email"], User.id != user_id
        ).first():
            raise HTTPException(status_code=409, detail="User with this email already exists") from None
        raise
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

    if user.role in PRIVILEGED_ROLES and current_user.role != "superadmin":
        raise HTTPException(status_code=403, detail="Privileged user management requires superadmin")
    user.is_active = False
    user.auth_version += 1
    record_audit(db, current_user, "user_deactivated", "user", user.id)
    db.commit()

    return {"message": "User deactivated successfully"}


@router.post("/users/{user_id}/reset-password")
def reset_user_password(
    user_id: int,
    data: UserPasswordResetAdmin,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Verified helpdesk recovery. Never return a plaintext password or disable MFA."""
    if user_id == current_user.id:
        raise HTTPException(status_code=403, detail="Use change-password for your own account")

    target = db.query(User).filter(User.id == user_id).with_for_update().first()
    if target is None:
        raise HTTPException(status_code=404, detail="User not found")
    if not target.is_active:
        raise HTTPException(status_code=409, detail="Account is deactivated")
    if target.role in PRIVILEGED_ROLES and current_user.role != "superadmin":
        raise HTTPException(status_code=403, detail="Privileged account recovery requires superadmin")

    client_key, account_key = keys_for(request, current_user.email)
    now = datetime.utcnow()
    enforce_login_limit(db, client_key, account_key, now)
    if not verify_password(data.operator_password, current_user.hashed_password):
        remember_failure(db, client_key, account_key, now)
        raise HTTPException(status_code=403, detail="Invalid operator credentials")
    if verify_password(data.new_password, target.hashed_password):
        raise HTTPException(status_code=400, detail="New password must differ from old password")

    target.hashed_password = get_password_hash(data.new_password)
    target.must_change_password = True  # Force recipient to replace temporary secret.
    target.auth_version += 1  # Immediately invalidate all previous JWTs and cookies.
    # Deliberately preserve TOTP enrollment, encrypted seed and recovery codes.
    record_audit(db, current_user, "password_reset_by_operator", "user", target.id)
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return {"message": "Password reset. Existing sessions revoked; MFA unchanged."}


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
    # Student-facing details resolve clubs by slug. Persist the complete CMS
    # record and make the public URL stable, including for Cyrillic titles.
    data = club_data.model_dump()
    data["name"] = data["name"].strip()
    if not data["name"]:
        raise HTTPException(status_code=422, detail="Club name is required")
    data["slug"] = canonical_slug(data["name"], data["slug"])
    validate_staff(db, data["leader_teacher_id"])
    if db.query(Club).filter(Club.name == data["name"]).first():
        raise HTTPException(status_code=400, detail="Club with this name already exists")
    if db.query(Club).filter(Club.slug == data["slug"]).first():
        raise HTTPException(status_code=409, detail="Club with this slug already exists")

    try:
        new_club = Club(**data)
        db.add(new_club)
        db.flush()
        record_audit(db, current_user, "club_created", "club", new_club.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Club name or slug already exists")
    db.refresh(new_club)
    return new_club

@router.get("/clubs", response_model=List[ClubResponse])
def list_all_clubs(
    skip: int = 0,
    limit: int = Query(100, ge=1, le=200),
    search: str = "",
    sort: Literal["default", "newest", "oldest"] = "default",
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

    if search.strip():
        query = query.filter(Club.name.icontains(search.strip()[:120], autoescape=True))
    if sort == "newest":
        query = query.order_by(Club.created_at.desc(), Club.id.desc())
    elif sort == "oldest":
        query = query.order_by(Club.created_at.asc(), Club.id.asc())
    else:
        query = query.order_by(Club.name, Club.id)
    clubs = query.offset(skip).limit(limit).all()
    return clubs


def close_club_requests(db: Session, club_id: int):
    db.query(ClubMembership).filter(
        ClubMembership.club_id == club_id, ClubMembership.status == "pending",
    ).update({"status": "club_closed", "left_at": datetime.utcnow()}, synchronize_session=False)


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
    club = db.query(Club).filter(Club.id == club_id).with_for_update().first()
    if not club:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Club not found"
        )

    update_data = club_data.model_dump(exclude_unset=True)
    if "leader_teacher_id" in update_data and update_data["leader_teacher_id"] != club.leader_teacher_id:
        validate_staff(db, update_data["leader_teacher_id"])
    if "name" in update_data:
        if not update_data["name"] or not update_data["name"].strip():
            raise HTTPException(status_code=422, detail="Club name is required")
        update_data["name"] = update_data["name"].strip()
    if "slug" in update_data:
        if update_data["slug"] is None:
            raise HTTPException(status_code=422, detail="Club slug cannot be null")
        update_data["slug"] = canonical_slug(update_data.get("name", club.name), update_data["slug"])
    elif not club.slug:
        # Restore the public URL when an older, slugless club is saved.
        update_data["slug"] = canonical_slug(update_data.get("name", club.name))

    if "name" in update_data and update_data["name"] != club.name and db.query(Club).filter(
        Club.name == update_data["name"], Club.id != club_id
    ).first():
        raise HTTPException(status_code=409, detail="Club with this name already exists")
    if "slug" in update_data and update_data["slug"] != club.slug and db.query(Club).filter(
        Club.slug == update_data["slug"], Club.id != club_id
    ).first():
        raise HTTPException(status_code=409, detail="Club with this slug already exists")

    try:
        if club.is_active and update_data.get("is_active") is False:
            close_club_requests(db, club.id)
        for field, value in update_data.items():
            setattr(club, field, value)
        if update_data:
            record_audit(db, current_user, "club_updated", "club", club.id)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Club name or slug already exists")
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
    club = db.query(Club).filter(Club.id == club_id).with_for_update().first()
    if not club:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Club not found"
        )

    club.is_active = False
    # Close stale pending requests, keeping the historical rows for audit.
    close_club_requests(db, club.id)
    record_audit(db, current_user, "club_deactivated", "club", club.id)
    db.commit()

    return {"message": "Club deactivated successfully"}


@router.delete("/users/{user_id}/permanent", status_code=204)
def delete_inactive_user(user_id: int, db: Session = Depends(get_db),
                         current_user: User = Depends(require_admin)):
    if current_user.role != "superadmin":
        raise HTTPException(status_code=403, detail="Only superadmin can permanently delete accounts")
    user = db.query(User).filter(User.id == user_id).with_for_update().first()
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.is_active or user.id == current_user.id:
        raise HTTPException(status_code=409, detail="Deactivate the account before permanently deleting it")
    # Preserve institutional content and audit records. Remove the account's
    # own records and detach its reviewer/actor references from other records.
    db.query(Resume).filter(Resume.user_id == user_id).delete(synchronize_session=False)
    db.query(Resume).filter(Resume.reviewer_id == user_id).update({"reviewer_id": None}, synchronize_session=False)
    db.query(AuditLog).filter(AuditLog.actor_id == user_id).update({"actor_id": None}, synchronize_session=False)
    db.query(ClubMembership).filter(ClubMembership.user_id == user_id).delete(synchronize_session=False)
    db.query(ClubModerator).filter(ClubModerator.user_id == user_id).delete(synchronize_session=False)
    record_audit(db, current_user, "user_permanently_deleted", "user", user_id)
    db.delete(user)
    db.commit()
    return Response(status_code=204)

class PreviewContent(BaseModel):
    fragments: list[str] = Field(max_length=100)


@router.post("/preview-html")
def preview_html(data: PreviewContent, current_user: User = Depends(get_current_user)):
    if not any(has_permission(current_user.role, permission) for permission in
               ("news:manage", "events:manage", "pages:manage", "programs:manage")):
        raise HTTPException(status_code=403, detail="Insufficient permissions")
    if sum(map(len, data.fragments)) > 1_000_000:
        raise HTTPException(status_code=413, detail="Preview content is too large")
    return [sanitize_cms_html(fragment) for fragment in data.fragments]
