from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, JSON
from datetime import datetime
from src.config.database import Base


class Teacher(Base):
    __tablename__ = "teachers"

    id = Column(Integer, primary_key=True, index=True)

    # Basic Info
    full_name = Column(String, nullable=False, index=True)
    short_name = Column(String, nullable=True)
    role = Column(String, nullable=True)  # "Преподаватель", "Доцент", "Ректор"
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    photo = Column(String, nullable=True)  # URL to uploaded photo

    # Academic Info
    academic_title = Column(String, nullable=True)  # "Доцент", "Профессор"
    degree = Column(String, nullable=True)  # "Кандидат наук", "Доктор наук"

    # Structured Data (stored as JSON)
    education = Column(JSON, nullable=True)  # Array of education entries
    qualifications = Column(JSON, nullable=True)  # Array of qualifications
    achievements = Column(JSON, nullable=True)  # Array of achievements

    # Categorization
    category = Column(String, nullable=False, index=True)
    # Values: "leadership", "teacher", "staff", "project_bureau"

    # Ordering and Status
    order = Column(Integer, default=0)  # For custom sorting
    is_active = Column(Boolean, default=True)

    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
