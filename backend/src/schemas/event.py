from src.schemas.cms_qa import Translations
from src.schemas._guards import reject_explicit_nulls
from pydantic import BaseModel, Field, field_validator, model_validator
from src.utils.html_sanitizer import sanitize_cms_html
from typing import Optional, List
from datetime import datetime, date
import re


class EventBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    slug: str = Field(..., min_length=1, max_length=200)
    excerpt: Optional[str] = None
    translations: Optional[Translations] = None
    organizer_teacher_id: Optional[int] = Field(default=None, gt=0)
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


def normalize_event_clock(value: Optional[str]) -> Optional[str]:
    if value is None or not value.strip():
        return None
    match = re.fullmatch(r"([01]?\d|2[0-3]):([0-5]\d)", value.strip())
    if match is None:
        raise ValueError("Event time must be HH:MM (24-hour clock)")
    return f"{int(match.group(1)):02d}:{match.group(2)}"


class EventCreate(EventBase):
    """Creation may omit a slug; the backend generates one from the title."""
    slug: Optional[str] = Field(default=None, min_length=1, max_length=200)

    @field_validator("event_time")
    @classmethod
    def valid_event_time(cls, value: Optional[str]) -> Optional[str]:
        return normalize_event_clock(value)

    @model_validator(mode="after")
    def published_requires_date(self):
        if self.status == "published" and self.event_date is None:
            raise ValueError("Published events require an event date")
        return self


class EventUpdate(BaseModel):
    @model_validator(mode="before")
    @classmethod
    def required_fields_cannot_be_null(cls, value):
        return reject_explicit_nulls(value, "title", "content", "status", "is_featured")


    """Schema for updating event - all fields optional"""
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    slug: Optional[str] = Field(None, min_length=1, max_length=200)
    excerpt: Optional[str] = None
    translations: Optional[Translations] = None
    organizer_teacher_id: Optional[int] = Field(default=None, gt=0)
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

    @field_validator("event_time")
    @classmethod
    def valid_event_time(cls, value: Optional[str]) -> Optional[str]:
        return normalize_event_clock(value)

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
    translations: Optional[Translations] = None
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
