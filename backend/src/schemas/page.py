from src.schemas.cms_qa import clean_page_blocks
from src.schemas._guards import reject_explicit_nulls
from pydantic import BaseModel, Field, field_validator, model_validator
from src.utils.html_sanitizer import sanitize_cms_html
from typing import Optional, List, Any
from datetime import datetime


class PageBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    slug: str = Field(..., min_length=1, max_length=200)
    content: Optional[str] = None  # Legacy field, now optional
    @field_validator("content")
    @classmethod
    def clean_content(cls, value: Optional[str]) -> Optional[str]:
        return sanitize_cms_html(value)

    content_blocks: Optional[List[Any]] = None  # Array of content blocks
    @field_validator("content_blocks")
    @classmethod
    def clean_blocks(cls, value):
        return clean_page_blocks(value)

    template_type: str = Field(default="default")
    show_in_menu: bool = False
    menu_location: str = Field(default="none")
    menu_order: int = Field(default=0)
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    meta_keywords: Optional[str] = None
    is_published: bool = False


class PageCreate(PageBase):
    """Creation may omit a slug; the backend generates one from the title."""
    slug: Optional[str] = Field(default=None, min_length=1, max_length=200)


class PageUpdate(BaseModel):
    @model_validator(mode="before")
    @classmethod
    def required_fields_cannot_be_null(cls, value):
        return reject_explicit_nulls(value, "title", "template_type", "show_in_menu", "menu_location", "menu_order", "is_published")


    """Schema for updating page - all fields optional"""
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    slug: Optional[str] = Field(None, min_length=1, max_length=200)
    content: Optional[str] = None
    @field_validator("content")
    @classmethod
    def clean_content(cls, value: Optional[str]) -> Optional[str]:
        return sanitize_cms_html(value)

    content_blocks: Optional[List[Any]] = None
    @field_validator("content_blocks")
    @classmethod
    def clean_blocks(cls, value):
        return clean_page_blocks(value)

    template_type: Optional[str] = None
    show_in_menu: Optional[bool] = None
    menu_location: Optional[str] = None
    menu_order: Optional[int] = None
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    meta_keywords: Optional[str] = None
    is_published: Optional[bool] = None


class PageResponse(PageBase):
    """Schema for page response"""
    id: int
    author_id: Optional[int]
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class PageListItem(BaseModel):
    """Schema for page list item (simplified)"""
    id: int
    title: str
    slug: str
    template_type: str
    is_published: bool
    created_at: datetime

    class Config:
        from_attributes = True
