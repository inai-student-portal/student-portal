from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, JSON
from datetime import datetime
from src.config.database import Base


class News(Base):
    __tablename__ = "news"

    translations = Column(JSON, nullable=True)
    related_ids = Column(JSON, nullable=True)

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, index=True)
    slug = Column(String, unique=True, nullable=False, index=True)

    # Content
    excerpt = Column(Text, nullable=True)  # Short description for preview
    content = Column(Text, nullable=False)  # Full article content

    # Classification
    category = Column(String, nullable=True)  # "События", "Конференции", etc.
    tags = Column(JSON, nullable=True)  # Array of tags

    # Publishing
    status = Column(String, default="draft")  # draft, published, archived
    publish_date = Column(DateTime, nullable=True)

    # Engagement
    views = Column(Integer, default=0)

    # Media
    cover_image = Column(String, nullable=True)  # URL to cover image

    # Features
    is_pinned = Column(Boolean, default=False)  # Pin to top of list

    # SEO
    seo_title = Column(String, nullable=True)
    seo_description = Column(Text, nullable=True)
    seo_keywords = Column(String, nullable=True)

    # Metadata
    author_id = Column(Integer, nullable=True)  # User who created
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
