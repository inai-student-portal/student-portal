from src.schemas.cms_qa import Translations
from src.schemas._guards import reject_explicit_nulls
from pydantic import BaseModel, Field, field_validator, model_validator
from src.utils.html_sanitizer import sanitize_cms_html
from typing import Optional, List
from datetime import datetime, timezone


def normalize_utc(value: Optional[datetime]) -> Optional[datetime]:
    """Persist UTC without tzinfo in the existing timestamp-without-timezone column."""
    if value is not None and value.tzinfo is not None:
        return value.astimezone(timezone.utc).replace(tzinfo=None)
    return value


class NewsBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    slug: str = Field(..., min_length=1, max_length=200)
    excerpt: Optional[str] = None
    translations: Optional[Translations] = None
    related_ids: Optional[List[int]] = Field(default=None, max_length=3)
    content: str = Field(..., min_length=1)
    @field_validator("content")
    @classmethod
    def clean_content(cls, value: str) -> str:
        return sanitize_cms_html(value) or ""

    category: Optional[str] = None
    tags: Optional[List[str]] = None
    status: str = Field(default="draft", pattern="^(draft|published|archived)$")
    publish_date: Optional[datetime] = None

    @field_validator("publish_date")
    @classmethod
    def normalize_publish_date(cls, value: Optional[datetime]) -> Optional[datetime]:
        return normalize_utc(value)

    cover_image: Optional[str] = None
    is_pinned: bool = False
    seo_title: Optional[str] = None
    seo_description: Optional[str] = None
    seo_keywords: Optional[str] = None


class NewsCreate(NewsBase):
    """Creation may omit a slug; the backend generates one from the title."""
    slug: Optional[str] = Field(default=None, min_length=1, max_length=200)


class NewsUpdate(BaseModel):
    @model_validator(mode="before")
    @classmethod
    def required_fields_cannot_be_null(cls, value):
        return reject_explicit_nulls(value, "title", "content", "status", "is_pinned")


    """Schema for updating news - all fields optional"""
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    slug: Optional[str] = Field(None, min_length=1, max_length=200)
    excerpt: Optional[str] = None
    translations: Optional[Translations] = None
    related_ids: Optional[List[int]] = Field(default=None, max_length=3)
    content: Optional[str] = Field(None, min_length=1)
    @field_validator("content")
    @classmethod
    def clean_content(cls, value: Optional[str]) -> Optional[str]:
        return sanitize_cms_html(value)

    category: Optional[str] = None
    tags: Optional[List[str]] = None
    status: Optional[str] = Field(None, pattern="^(draft|published|archived)$")
    publish_date: Optional[datetime] = None

    @field_validator("publish_date")
    @classmethod
    def normalize_publish_date(cls, value: Optional[datetime]) -> Optional[datetime]:
        return normalize_utc(value)

    cover_image: Optional[str] = None
    is_pinned: Optional[bool] = None
    seo_title: Optional[str] = None
    seo_description: Optional[str] = None
    seo_keywords: Optional[str] = None


class NewsResponse(NewsBase):
    """Schema for news response"""
    id: int
    views: int
    author_id: Optional[int]
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class NewsListItem(BaseModel):
    """Schema for news list item (simplified)"""
    id: int
    translations: Optional[Translations] = None
    title: str
    excerpt: Optional[str]
    cover_image: Optional[str]
    category: Optional[str]
    status: str
    publish_date: Optional[datetime]
    views: int
    is_pinned: bool
    created_at: datetime

    class Config:
        from_attributes = True


class PublicNewsCatalog(BaseModel):
    """Paginated public archive response; only published list fields are exposed."""
    items: List[NewsListItem]
    total: int
    categories: List[str]
