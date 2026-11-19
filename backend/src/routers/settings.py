from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
from src.config.database import get_db
from src.utils.audit import record_audit
from src.models.user import User
from src.models.setting import Setting
from src.schemas.setting import SettingCreate, SettingUpdate, SettingResponse, SettingsBulkUpdate
from src.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/admin/settings", tags=["Settings"])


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


@router.get("", response_model=List[SettingResponse])
def list_settings(
    category: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    List all settings with optional category filter (admin only)
    """
    query = db.query(Setting)

    # Filter by category
    if category:
        query = query.filter(Setting.category == category)

    settings = query.order_by(Setting.category, Setting.key).all()
    return settings


# Public configuration is an explicit allowlist, never the entire settings table.
# Keys not named here, including future admin-only settings and secrets, stay private.
PUBLIC_SETTING_KEYS = {
    "site_name",
    "site_description",
    "contact_email",
    "contact_phone",
    "contact_hours",
    "contact_address",
    "instagram_url",
    "facebook_url",
    "telegram_url",
    "youtube_url",
    "seo_title",
    "seo_description",
}


def canonical_setting_category(key: str, category: str | None) -> str | None:
    if key not in PUBLIC_SETTING_KEYS:
        return category
    if key.startswith("contact_"):
        return "contacts"
    if key.endswith("_url"):
        return "social"
    if key.startswith("seo_"):
        return "seo"
    return "general"


@router.get("/public")
def get_public_settings(
    db: Session = Depends(get_db)
):
    """
    Get public settings (no auth required)
    Returns settings as key-value pairs
    """
    settings = db.query(Setting).filter(Setting.key.in_(PUBLIC_SETTING_KEYS)).all()

    # Group by category
    result = {}
    for setting in settings:
        category = canonical_setting_category(setting.key, setting.category)
        if category not in result:
            result[category] = {}
        result[category][setting.key] = setting.value

    return result


@router.get("/{setting_id}", response_model=SettingResponse)
def get_setting(
    setting_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get single setting by ID (admin only)
    """
    setting = db.query(Setting).filter(Setting.id == setting_id).first()
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Setting not found"
        )
    return setting


@router.get("/key/{key}", response_model=SettingResponse)
def get_setting_by_key(
    key: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get setting by key (admin only)
    """
    setting = db.query(Setting).filter(Setting.key == key).first()
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Setting not found"
        )
    return setting


@router.post("", response_model=SettingResponse, status_code=status.HTTP_201_CREATED)
def create_setting(
    setting_data: SettingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Create new setting (admin only)
    """
    # Check if key already exists
    existing_setting = db.query(Setting).filter(Setting.key == setting_data.key).first()
    if existing_setting:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Setting with this key already exists"
        )

    # Create new setting
    new_setting = Setting(
        key=setting_data.key,
        value=setting_data.value,
        category=canonical_setting_category(setting_data.key, setting_data.category),
        description=setting_data.description
    )

    db.add(new_setting)
    db.flush()
    record_audit(db, current_user, "created", "setting", new_setting.id)
    db.commit()
    db.refresh(new_setting)

    return new_setting


@router.put("/{setting_id}", response_model=SettingResponse)
def update_setting(
    setting_id: int,
    setting_data: SettingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Update setting (admin only)
    """
    setting = db.query(Setting).filter(Setting.id == setting_id).first()
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Setting not found"
        )

    # Update only provided fields
    update_data = setting_data.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(setting, field, value)

    setting.category = canonical_setting_category(setting.key, setting.category)
    setting.updated_at = datetime.utcnow()
    record_audit(db, current_user, "updated", "setting", setting.id)
    db.commit()
    db.refresh(setting)

    return setting


@router.post("/bulk-update")
def bulk_update_settings(
    bulk_data: SettingsBulkUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Bulk update settings (admin only)
    Creates new settings if they don't exist, updates if they do
    """
    updated_count = 0
    created_count = 0

    for key, value in sorted(bulk_data.settings.items()):
        setting = db.query(Setting).filter(Setting.key == key).with_for_update().first()

        if setting:
            if setting.value == value:
                continue
            # Update existing
            setting.value = value
            setting.updated_at = datetime.utcnow()
            updated_count += 1
        else:
            # Create new
            new_setting = Setting(key=key, value=value, category=canonical_setting_category(key, "general"))
            db.add(new_setting)
            created_count += 1

    if updated_count or created_count:
        record_audit(db, current_user, "bulk_updated", "settings", None)
    db.commit()

    return {
        "message": "Settings updated successfully",
        "updated": updated_count,
        "created": created_count
    }


@router.delete("/{setting_id}")
def delete_setting(
    setting_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Delete setting (admin only)
    """
    setting = db.query(Setting).filter(Setting.id == setting_id).first()
    if not setting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Setting not found"
        )

    record_audit(db, current_user, "deleted", "setting", setting.id)
    db.delete(setting)
    db.commit()

    return {"message": "Setting deleted successfully"}
