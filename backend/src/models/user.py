from sqlalchemy import Column, Integer, String, Boolean, DateTime, JSON
from datetime import datetime
from src.config.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    short_name = Column(String, nullable=True)
    auth_version = Column(Integer, nullable=False, default=0, server_default="0")
    must_change_password = Column(Boolean, nullable=False, default=False, server_default="0")
    # TOTP shared secrets are encrypted at rest with MFA_ENCRYPTION_KEY.
    mfa_enabled = Column(Boolean, nullable=False, default=False, server_default="0")
    mfa_secret_encrypted = Column(String(512), nullable=True)
    mfa_pending_secret_encrypted = Column(String(512), nullable=True)
    mfa_pending_created_at = Column(DateTime, nullable=True)
    mfa_last_counter = Column(Integer, nullable=True)
    # One-way HMAC hashes of one-use recovery codes (never plaintext).
    mfa_recovery_hashes = Column(JSON, nullable=True)
    role = Column(String, default="student")  # student, teacher, admin
    course = Column(String, nullable=True)  # "2 курс"
    group = Column(String, nullable=True)  # "АИН-1-24"
    direction = Column(String, nullable=True)  # "Программные технологии"
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
