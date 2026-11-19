from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, JSON, Date, Time
from datetime import datetime
from src.config.database import Base


class Event(Base):
    __tablename__ = "events"

    translations = Column(JSON, nullable=True)
    organizer_teacher_id = Column(Integer, nullable=True)

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, index=True)
    slug = Column(String, unique=True, nullable=False, index=True)

    # Content
    excerpt = Column(Text, nullable=True)  # Short description for preview
    content = Column(Text, nullable=False)  # Full event description/program

    # Classification
    category = Column(String, nullable=True)  # "Хакатоны", "Гостевые лекции", "Спорт", etc.
    tags = Column(JSON, nullable=True)  # Array of tags

    # Event Details
    event_date = Column(Date, nullable=True)  # Date of the event
    event_time = Column(String, nullable=True)  # Time of the event (stored as string like "14:00")
    location = Column(String, nullable=True)  # Event location
    organizer = Column(String, nullable=True)  # Who organizes the event

    # Publishing
    status = Column(String, default="draft")  # draft, published, archived

    # Engagement
    views = Column(Integer, default=0)

    # Media
    cover_image = Column(String, nullable=True)  # URL to event poster/banner

    # Features
    is_featured = Column(Boolean, default=False)  # Featured event (show in slider)

    # SEO
    seo_title = Column(String, nullable=True)
    seo_description = Column(Text, nullable=True)
    seo_keywords = Column(String, nullable=True)

    # Metadata
    author_id = Column(Integer, nullable=True)  # User who created
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
