from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class PageBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    slug: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1)
    template_type: str = Field(default="default")
    meta_title: Optional[str] = None
    meta_description: Optional[str] = None
    meta_keywords: Optional[str] = None
    is_published: bool = False


class PageCreate(PageBase):
    """Schema for creating page"""
    pass


class PageUpdate(BaseModel):
    """Schema for updating page - all fields optional"""
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    slug: Optional[str] = Field(None, min_length=1, max_length=200)
    content: Optional[str] = Field(None, min_length=1)
    template_type: Optional[str] = None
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
