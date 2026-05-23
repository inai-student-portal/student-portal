from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from datetime import datetime
from src.config.database import Base


class Page(Base):
    __tablename__ = "pages"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, index=True)
    slug = Column(String, unique=True, nullable=False, index=True)

    # Content
    content = Column(Text, nullable=False)

    # Template type (for different page layouts)
    template_type = Column(String, default="default")  # default, home, about, contact, etc.

    # SEO
    meta_title = Column(String, nullable=True)
    meta_description = Column(Text, nullable=True)
    meta_keywords = Column(String, nullable=True)

    # Publishing
    is_published = Column(Boolean, default=False)

    # Metadata
    author_id = Column(Integer, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
