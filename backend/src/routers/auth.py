from fastapi import APIRouter, Depends, HTTPException, status, Request, Response
import os
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from src.config.database import get_db
from src.models.user import User
from src.schemas.auth import LoginRequest, TokenResponse, UserResponse, ChangePasswordRequest
from src.utils.auth import verify_password, create_access_token, get_password_hash, ACCESS_TOKEN_EXPIRE_MINUTES
from src.utils.dependencies import get_current_user
from src.utils.permissions import PRIVILEGED_ROLES
from src.utils.login_throttle import keys_for, enforce_login_limit, remember_failure
from src.routers.mfa import consume_second_factor

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# Prevent account enumeration by doing a password-hash check even for unknown users.
_UNKNOWN_USER_HASH = get_password_hash("unused-dummy-login-password")


@router.post("/login", response_model=TokenResponse)
def login(login_data: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    """
    Login endpoint - authenticate user and return JWT token
    """
    client_hash, account_hash = keys_for(request, login_data.email)
    now = datetime.utcnow()
    enforce_login_limit(db, client_hash, account_hash, now)

    # Constant-style failure messages and dummy hash verification prevent
    # disclosing whether an address belongs to an account.
    user = db.query(User).filter(User.email == login_data.email).first()
    valid_password = verify_password(
        login_data.password,
        user.hashed_password if user else _UNKNOWN_USER_HASH,
    )
    is_student = user is not None and user.role == "student"
    is_staff = user is not None and user.role in PRIVILEGED_ROLES
    # API clients may omit the audience. Both browser forms send it explicitly.
    audience_allowed = (
        (is_student and login_data.audience in (None, "student"))
        or (is_staff and login_data.audience in (None, "staff"))
    )
    if not user or not valid_password or not user.is_active or not audience_allowed:
        remember_failure(db, client_hash, account_hash, now)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # A password is not enough for a staff member who has enrolled MFA.
    # Do not issue any cookie/JWT before the second factor is consumed.
    if user.mfa_enabled:
        if not login_data.otp_code and not login_data.recovery_code:
            raise HTTPException(status_code=401, detail="Two-factor code required")
        if not consume_second_factor(db, user, login_data.otp_code, login_data.recovery_code):
            remember_failure(db, client_hash, account_hash, now)
            raise HTTPException(status_code=401, detail="Incorrect email, password or two-factor code")

    # Create access token
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email, "ver": user.auth_version},
        expires_delta=access_token_expires
    )

    # JS cannot read this cookie. Browser clients authenticate via credentials: include.
    # Developer API clients without an Origin header retain an optional bearer response.
    is_debug = os.getenv("DEBUG", "true").strip().lower() == "true"
    secure_cookie = os.getenv("COOKIE_SECURE", "false").strip().lower() == "true"
    if not is_debug and not secure_cookie:
        raise HTTPException(status_code=500, detail="Secure cookie must be enabled in production")
    response.set_cookie(
        key="auth_token", value=access_token, httponly=True,
        secure=secure_cookie, samesite="lax",
        max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60, path="/",
    )
    # Do not place tokens in response JSON exposed to browser JavaScript.
    browser_request = bool(request.headers.get("origin"))
    return TokenResponse(
        access_token=None if browser_request else access_token,
        token_type="bearer",
    )


@router.get("/me", response_model=UserResponse)
def get_current_user_info(current_user: User = Depends(get_current_user)):
    """
    Get current authenticated user information
    """
    return current_user


@router.post("/logout")
def logout(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Revoke every outstanding session for this account and clear the cookie."""
    current_user.auth_version += 1
    db.commit()
    response.delete_cookie(key="auth_token", path="/", samesite="lax")
    return {"message": "Session revoked"}


@router.post("/change-password")
def change_password(
    password_data: ChangePasswordRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Change user password
    """
    # Verify old password
    if not verify_password(password_data.old_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect old password"
        )

    # A reset credential must be replaced with a different password.
    if verify_password(password_data.new_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="New password must differ")

    # Update password, clear the temporary-credential restriction and revoke
    # the temporary token; the user must reauthenticate.
    current_user.hashed_password = get_password_hash(password_data.new_password)
    current_user.must_change_password = False
    current_user.auth_version += 1
    db.commit()

    response.delete_cookie(key="auth_token", path="/", samesite="lax")
    return {"message": "Password changed. Sign in again."}
