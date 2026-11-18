"""Shared database-backed password guessing protection.

Failed attempts are HMAC-keyed (no raw IP or email retained). The pair limit
does not lock an account globally when an attacker guesses from one address,
and the per-client limit prevents trying many accounts from one address.
Reverse proxies must provide trusted client IPs to Uvicorn; never trust user
supplied X-Forwarded-For in application code.
"""
from datetime import datetime, timedelta
import hashlib
import hmac

from fastapi import HTTPException, Request
from sqlalchemy.orm import Session

from src.models.login_attempt import LoginAttempt
from src.utils.auth import SECRET_KEY

WINDOW = timedelta(minutes=15)
MAX_PAIR_FAILURES = 5
MAX_CLIENT_FAILURES = 30


def fingerprint(label: str, value: str) -> str:
    return hmac.new(SECRET_KEY.encode("utf-8"),
                    f"login:{label}:{value}".encode("utf-8"),
                    hashlib.sha256).hexdigest()


def keys_for(request: Request, email: str) -> tuple[str, str]:
    # Rely on the ASGI server's trusted-proxy settings, not spoofable headers.
    client = request.client.host if request.client else "unknown"
    return fingerprint("client", client), fingerprint("account", email.strip().casefold())


def enforce_login_limit(db: Session, client_hash: str, account_hash: str, now: datetime) -> None:
    cutoff = now - WINDOW
    recent = db.query(LoginAttempt).filter(
        LoginAttempt.client_hash == client_hash,
        LoginAttempt.created_at >= cutoff,
    )
    # Target-specific protection must always run before password hashing.
    # A shared campus NAT must not lock out unrelated valid accounts.
    if recent.filter(
        LoginAttempt.account_hash == account_hash
    ).count() >= MAX_PAIR_FAILURES:
        raise HTTPException(
            status_code=429,
            detail="Too many login attempts. Try again later.",
            headers={"Retry-After": str(int(WINDOW.total_seconds()))},
        )


def remember_failure(db: Session, client_hash: str, account_hash: str, now: datetime) -> None:
    # The global client cap applies to *failed* authentication only; valid
    # credentials on a shared school IP are not denied by other users' errors.
    # Edge/WAF rate limits are still required against distributed CPU floods.
    count = db.query(LoginAttempt).filter(
        LoginAttempt.client_hash == client_hash,
        LoginAttempt.created_at >= now - WINDOW,
    ).count()
    if count >= MAX_CLIENT_FAILURES:
        raise HTTPException(
            status_code=429,
            detail="Too many login attempts. Try again later.",
            headers={"Retry-After": str(int(WINDOW.total_seconds()))},
        )
    db.add(LoginAttempt(
        client_hash=client_hash, account_hash=account_hash, created_at=now
    ))
    # Retain only the active window. Prune on writes to avoid an unbounded
    # table without relying on a separately configured scheduler.
    db.query(LoginAttempt).filter(LoginAttempt.created_at < now - WINDOW).delete(
        synchronize_session=False
    )
    db.commit()
