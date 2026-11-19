"""Staff self-service TOTP enrollment and recovery controls.

MFA is opt-in per staff user until approved institutional rollout. Setup
requires the current password, and confirmation revokes existing sessions.
The secret is encrypted at rest; recovery codes are shown only once.
"""
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from src.config.database import get_db
from src.models.user import User
from src.utils.auth import verify_password
from src.utils.audit import record_audit
from src.utils.dependencies import get_current_user
from src.utils.login_throttle import keys_for, enforce_login_limit, remember_failure
from src.utils.mfa import (
    counter_for_code, decrypt_secret, encrypt_secret,
    make_recovery_codes, new_secret, provisioning_uri, recovery_index,
)

router = APIRouter(prefix="/api/auth/mfa", tags=["Staff multi-factor authentication"])

STAFF_ROLES = frozenset({"admin", "superadmin", "news_editor", "news_contributor", "events_editor", "resume_moderator"})
PENDING_TTL = timedelta(minutes=10)


class SetupRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class CodeRequest(BaseModel):
    code: str = Field(pattern=r"^[0-9]{6}$")


class DisableRequest(BaseModel):
    password: str = Field(min_length=1, max_length=128)
    otp_code: str | None = Field(default=None, pattern=r"^[0-9]{6}$")
    recovery_code: str | None = Field(default=None, max_length=32)


def require_staff(user: User = Depends(get_current_user)) -> User:
    if user.role not in STAFF_ROLES:
        raise HTTPException(status_code=403, detail="Staff access required")
    return user


def _limited_attempt(request: Request, db: Session, email: str):
    client, account = keys_for(request, email)
    now = datetime.utcnow()
    enforce_login_limit(db, client, account, now)
    return client, account, now


def _failed_attempt(db: Session, attempt) -> None:
    client, account, now = attempt
    remember_failure(db, client, account, now)


def consume_second_factor(
    db: Session, user: User, otp_code: str | None, recovery_code: str | None,
    commit_on_success: bool = True,
) -> bool:
    """Use one OTP counter or one recovery code, committed under row lock."""
    locked = db.query(User).filter(User.id == user.id).with_for_update().one()
    if not locked.mfa_enabled:
        return False
    if otp_code:
        secret = decrypt_secret(locked.mfa_secret_encrypted)
        counter = counter_for_code(secret, otp_code, locked.mfa_last_counter)
        if counter is not None:
            locked.mfa_last_counter = counter
            if commit_on_success:
                db.commit()
            return True
    if recovery_code:
        codes = list(locked.mfa_recovery_hashes or [])
        index = recovery_index(codes, recovery_code)
        if index is not None:
            locked.mfa_recovery_hashes = codes[:index] + codes[index + 1:]
            if commit_on_success:
                db.commit()
            return True
    return False


@router.get("/status")
def mfa_status(user: User = Depends(require_staff)):
    return {
        "enabled": bool(user.mfa_enabled),
        "pending": bool(user.mfa_pending_secret_encrypted and not user.mfa_enabled),
        "recovery_codes_remaining": len(user.mfa_recovery_hashes or []) if user.mfa_enabled else 0,
    }


@router.post("/setup")
def setup_mfa(
    data: SetupRequest,
    request: Request,
    response: Response,
    user: User = Depends(require_staff),
    db: Session = Depends(get_db),
):
    attempt = _limited_attempt(request, db, user.email)
    if not verify_password(data.password, user.hashed_password):
        _failed_attempt(db, attempt)
        raise HTTPException(status_code=403, detail="Invalid credentials")
    if user.mfa_enabled:
        raise HTTPException(status_code=409, detail="MFA is already enabled")
    secret = new_secret()
    user.mfa_pending_secret_encrypted = encrypt_secret(secret)
    user.mfa_pending_created_at = datetime.utcnow()
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return {
        "secret": secret,
        "otpauth_uri": provisioning_uri(secret, user.email),
        "expires_in_seconds": 600,
    }


@router.post("/confirm")
def confirm_mfa(
    data: CodeRequest,
    request: Request,
    response: Response,
    user: User = Depends(require_staff),
    db: Session = Depends(get_db),
):
    attempt = _limited_attempt(request, db, user.email)
    if user.mfa_enabled or not user.mfa_pending_secret_encrypted or not user.mfa_pending_created_at:
        raise HTTPException(status_code=409, detail="No pending MFA enrollment")
    if datetime.utcnow() - user.mfa_pending_created_at > PENDING_TTL:
        user.mfa_pending_secret_encrypted = None
        user.mfa_pending_created_at = None
        db.commit()
        raise HTTPException(status_code=410, detail="MFA setup expired")
    secret = decrypt_secret(user.mfa_pending_secret_encrypted)
    counter = counter_for_code(secret, data.code)
    if counter is None:
        _failed_attempt(db, attempt)
        raise HTTPException(status_code=400, detail="Invalid confirmation code")

    recovery_codes, recovery_hashes = make_recovery_codes()
    user.mfa_secret_encrypted = user.mfa_pending_secret_encrypted
    user.mfa_pending_secret_encrypted = None
    user.mfa_pending_created_at = None
    user.mfa_last_counter = counter
    user.mfa_recovery_hashes = recovery_hashes
    user.mfa_enabled = True
    user.auth_version += 1  # All existing sessions must reauthenticate with MFA.
    record_audit(db, user, "mfa_enabled", "user", user.id)
    db.commit()
    response.delete_cookie(key="auth_token", path="/", samesite="lax")
    response.headers["Cache-Control"] = "no-store"
    return {
        "enabled": True,
        "recovery_codes": recovery_codes,
        "message": "Save recovery codes securely. They cannot be displayed again. Sign in again.",
    }


@router.post("/disable")
def disable_mfa(
    data: DisableRequest,
    request: Request,
    response: Response,
    user: User = Depends(require_staff),
    db: Session = Depends(get_db),
):
    attempt = _limited_attempt(request, db, user.email)
    if not user.mfa_enabled:
        raise HTTPException(status_code=409, detail="MFA is not enabled")
    if not verify_password(data.password, user.hashed_password) or not consume_second_factor(
        db, user, data.otp_code, data.recovery_code, commit_on_success=False
    ):
        _failed_attempt(db, attempt)
        raise HTTPException(status_code=403, detail="Invalid credentials")

    user.mfa_enabled = False
    user.mfa_secret_encrypted = None
    user.mfa_pending_secret_encrypted = None
    user.mfa_pending_created_at = None
    user.mfa_last_counter = None
    user.mfa_recovery_hashes = None
    user.auth_version += 1
    record_audit(db, user, "mfa_disabled", "user", user.id)
    db.commit()
    response.delete_cookie(key="auth_token", path="/", samesite="lax")
    response.headers["Cache-Control"] = "no-store"
    return {"enabled": False, "message": "MFA disabled. Sign in again."}
