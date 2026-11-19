"""Centralised role-to-permission mapping for the Student Portal.

Legacy 'admin' retains operational access, but only superadmin can
grant privileged roles. Unknown roles have no administrative rights.
"""
from fastapi import Depends, HTTPException
from src.models.user import User
from src.utils.dependencies import get_current_user

ROLE_PERMISSIONS = {
    "student": frozenset(),
    "teacher": frozenset(),
    "news_contributor": frozenset({"news:manage", "news:read", "media:images"}),
    "news_editor": frozenset({"news:manage", "news:read", "media:images"}),
    "events_editor": frozenset({"events:manage", "events:read", "media:images"}),
    "resume_moderator": frozenset({"resumes:review"}),
    "admin": frozenset({
        "news:manage", "news:read", "events:manage", "events:read",
        "pages:manage", "teachers:manage", "programs:manage",
        "documents:manage", "partners:manage", "clubs:manage",
        "clubs:review", "resumes:review", "settings:manage",
        "users:read", "users:manage", "dashboard:read", "audit:read",
        "media:images", "media:documents",
    }),
    "superadmin": frozenset({
        "news:manage", "news:read", "events:manage", "events:read",
        "pages:manage", "teachers:manage", "programs:manage",
        "documents:manage", "partners:manage", "clubs:manage",
        "clubs:review", "resumes:review", "settings:manage",
        "users:read", "users:manage", "users:privileged",
        "dashboard:read", "audit:read", "media:images", "media:documents",
    }),
}
PRIVILEGED_ROLES = frozenset({"admin", "superadmin", "news_editor", "news_contributor", "events_editor", "resume_moderator"})


def has_permission(role: str, permission: str) -> bool:
    return permission in ROLE_PERMISSIONS.get(role, frozenset())


def require_permission(permission: str):
    def check(current_user: User = Depends(get_current_user)) -> User:
        if not current_user.is_active or not has_permission(current_user.role, permission):
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return current_user
    return check
