"""Privacy-preserving failed-login telemetry for database-backed throttling.

Only HMAC fingerprints are stored; no raw IP addresses, email addresses,
passwords, or successful login events.
"""
from datetime import datetime
from sqlalchemy import Column, DateTime, Index, Integer, String
from src.config.database import Base


class LoginAttempt(Base):
    __tablename__ = "login_attempts"

    id = Column(Integer, primary_key=True)
    client_hash = Column(String(64), nullable=False)
    account_hash = Column(String(64), nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    __table_args__ = (
        Index("ix_login_attempts_client_created", "client_hash", "created_at"),
        Index("ix_login_attempts_pair_created", "client_hash", "account_hash", "created_at"),
        Index("ix_login_attempts_created", "created_at"),
    )
