from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, JSON
from datetime import datetime
from src.config.database import Base


class Page(Base):
    __tablename__ = "pages"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, index=True)
    slug = Column(String, unique=True, nullable=False, index=True)

    # Content blocks (JSON array of blocks)
    # Each block: { type: 'text' | 'image' | 'text-image', content: str, image_url: str, layout: 'left' | 'right' }
    content_blocks = Column(JSON, nullable=True)

    # Legacy content field (for backward compatibility)
    content = Column(Text, nullable=True)

    # Template type (for different page layouts)
    template_type = Column(String, default="default")  # default, home, about, contact, etc.

    # Menu settings
    show_in_menu = Column(Boolean, default=False)
    menu_location = Column(String, default="none")  # none, about, applicants, students, alumni
    menu_order = Column(Integer, default=0)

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
