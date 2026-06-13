from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, JSON
from datetime import datetime
from src.config.database import Base


class Program(Base):
    __tablename__ = "programs"

    id = Column(Integer, primary_key=True, index=True)

    # Basic Info
    title = Column(String, nullable=False, index=True)
    slug = Column(String, unique=True, nullable=False, index=True)
    description = Column(Text, nullable=False)
    image = Column(String, nullable=True)  # Icon/logo for program card

    # Category
    category = Column(String, nullable=False, index=True)
    # Values: "bachelor", "master"

    # Page Details
    hero_image = Column(String, nullable=True)  # Large hero image for detail page
    intro_text = Column(Text, nullable=True)
    career_text = Column(Text, nullable=True)
    conclusion_text = Column(Text, nullable=True)

    # Structured Data (stored as JSON)
    features = Column(JSON, nullable=True)  # Array of {icon, title, desc}
    skills = Column(JSON, nullable=True)  # Array of skill strings
    curriculum = Column(JSON, nullable=True)  # Array of {year, subjects[]}

    # Ordering and Status
    order = Column(Integer, default=0)  # For custom sorting
    is_active = Column(Boolean, default=True)
    is_published = Column(Boolean, default=False)

    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
