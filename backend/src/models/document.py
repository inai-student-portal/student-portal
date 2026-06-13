from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from datetime import datetime
from src.config.database import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)

    # Basic Info
    title = Column(String, nullable=False, index=True)
    description = Column(Text, nullable=True)

    # File Info
    file_path = Column(String, nullable=False)  # Path to uploaded file
    file_name = Column(String, nullable=False)  # Original filename
    file_size = Column(Integer, nullable=True)  # Size in bytes
    file_type = Column(String, nullable=True)   # MIME type or extension

    # Category
    category = Column(String, nullable=False, index=True)
    # Values: "regulations", "forms", "schedules", "schedules-academic", "schedules-exams", "schedules-defense", "syllabi", "guidelines", "other"

    # Metadata
    version = Column(String, nullable=True)  # Document version (e.g., "1.0", "2023")
    author = Column(String, nullable=True)   # Who created/uploaded

    # Ordering and Status
    order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    is_published = Column(Boolean, default=False)

    # Download tracking
    download_count = Column(Integer, default=0)

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
