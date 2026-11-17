from pydantic import BaseModel, Field, field_validator, model_validator
from src.utils.html_sanitizer import sanitize_cms_html
from typing import Optional, List
from datetime import datetime, date


class EventBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    slug: str = Field(..., min_length=1, max_length=200)
    excerpt: Optional[str] = None
    content: str = Field(..., min_length=1)
    @field_validator("content")
    @classmethod
    def clean_content(cls, value: str) -> str:
        return sanitize_cms_html(value) or ""

    category: Optional[str] = None
    tags: Optional[List[str]] = None
    status: str = Field(default="draft", pattern="^(draft|published|archived)$")
    event_date: Optional[date] = None
    event_time: Optional[str] = None
    location: Optional[str] = None
    organizer: Optional[str] = None
    cover_image: Optional[str] = None
    is_featured: bool = False
    seo_title: Optional[str] = None
    seo_description: Optional[str] = None
    seo_keywords: Optional[str] = None


class EventCreate(EventBase):
    """Creation may omit a slug; the backend generates one from the title."""
    slug: Optional[str] = Field(default=None, min_length=1, max_length=200)

    @model_validator(mode="after")
    def published_requires_date(self):
        if self.status == "published" and self.event_date is None:
            raise ValueError("Published events require an event date")
        return self


class EventUpdate(BaseModel):
    """Schema for updating event - all fields optional"""
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    slug: Optional[str] = Field(None, min_length=1, max_length=200)
    excerpt: Optional[str] = None
    content: Optional[str] = Field(None, min_length=1)
    @field_validator("content")
    @classmethod
    def clean_content(cls, value: Optional[str]) -> Optional[str]:
        return sanitize_cms_html(value)

    category: Optional[str] = None
    tags: Optional[List[str]] = None
    status: Optional[str] = Field(None, pattern="^(draft|published|archived)$")
    event_date: Optional[date] = None
    event_time: Optional[str] = None
    location: Optional[str] = None
    organizer: Optional[str] = None
    cover_image: Optional[str] = None
    is_featured: Optional[bool] = None
    seo_title: Optional[str] = None
    seo_description: Optional[str] = None
    seo_keywords: Optional[str] = None


class EventResponse(EventBase):
    """Schema for event response"""
    id: int
    views: int
    author_id: Optional[int]
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class EventListItem(BaseModel):
    """Schema for event list item (simplified)"""
    id: int
    title: str
    excerpt: Optional[str]
    cover_image: Optional[str]
    category: Optional[str]
    status: str
    event_date: Optional[date]
    event_time: Optional[str]
    location: Optional[str]
    is_featured: bool
    created_at: datetime

    class Config:
        from_attributes = True


class PublicEventCatalog(BaseModel):
    """Paginated public archive response; only published list fields are exposed."""
    items: List[EventListItem]
    total: int
    categories: List[str]
