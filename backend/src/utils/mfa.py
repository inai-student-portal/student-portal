"""TOTP and one-time recovery-code primitives for staff MFA.

Secrets are encrypted with a stable, environment-provided Fernet key.
Recovery codes are returned once and only HMAC digests are persisted.
"""
import hashlib
import binascii
import hmac
import os
import secrets
import time

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException
import pyotp

from src.utils.auth import SECRET_KEY


def _cipher() -> Fernet:
    key = os.getenv("MFA_ENCRYPTION_KEY", "")
    try:
        return Fernet(key.encode("ascii"))
    except (ValueError, TypeError, binascii.Error):
        # Never create a new key during a process restart: that would destroy
        # access to enrolled accounts.
        raise HTTPException(status_code=503, detail="MFA service is not configured")


def encrypt_secret(secret: str) -> str:
    return _cipher().encrypt(secret.encode("ascii")).decode("ascii")


def decrypt_secret(ciphertext: str | None) -> str:
    if not ciphertext:
        raise HTTPException(status_code=503, detail="MFA configuration unavailable")
    try:
        return _cipher().decrypt(ciphertext.encode("ascii")).decode("ascii")
    except (InvalidToken, ValueError):
        raise HTTPException(status_code=503, detail="MFA configuration unavailable")


def new_secret() -> str:
    return pyotp.random_base32()


def provisioning_uri(secret: str, email: str) -> str:
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name="INAI Student Portal")


def counter_for_code(secret: str, code: str | None, last_counter: int | None = None) -> int | None:
    if not code or len(code) != 6 or not code.isascii() or not code.isdecimal():
        return None
    totp = pyotp.TOTP(secret)
    current = int(time.time() // 30)
    for counter in (current - 1, current, current + 1):
        if counter < 0 or (last_counter is not None and counter <= last_counter):
            continue
        if hmac.compare_digest(totp.at(counter * 30), code):
            return counter
    return None


def recovery_hash(code: str) -> str:
    normalized = code.replace("-", "").replace(" ", "").upper()
    return hmac.new(SECRET_KEY.encode("utf-8"),
                    f"mfa:recovery:{normalized}".encode("utf-8"),
                    hashlib.sha256).hexdigest()


def make_recovery_codes() -> tuple[list[str], list[str]]:
    raw = [secrets.token_hex(8).upper() for _ in range(8)]
    formatted = ["-".join(code[i:i + 4] for i in range(0, 16, 4)) for code in raw]
    return formatted, [recovery_hash(code) for code in formatted]


def recovery_index(hashes: list[str] | None, submitted: str | None) -> int | None:
    if not submitted or len(submitted) > 32:
        return None
    digest = recovery_hash(submitted)
    for index, stored in enumerate(hashes or []):
        if hmac.compare_digest(digest, stored):
            return index
    return None
