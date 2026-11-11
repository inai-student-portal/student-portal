"""Private student resume; never expose via public routes."""
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, JSON, String, Text

from src.config.database import Base


class Resume(Base):
    __tablename__ = "resumes"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, unique=True, index=True)
    full_name = Column(String(200), nullable=False)
    city = Column(String(120), nullable=False)
    linkedin = Column(String(500), nullable=True)
    github = Column(String(500), nullable=True)
    education = Column(JSON, nullable=False)
    projects = Column(JSON, nullable=False)
    experience = Column(JSON, nullable=False)
    skills = Column(JSON, nullable=False)
    status = Column(String(20), nullable=False, default="pending")
    # Consent for separately approved publication; no public route is provided.
    consent_to_publish = Column(Boolean, nullable=False, default=False)
    reviewer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    review_note = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)
