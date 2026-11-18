from src.schemas._guards import reject_explicit_nulls
from pydantic import BaseModel, Field, model_validator
from typing import Optional
from datetime import datetime


class DocumentBase(BaseModel):
    title: str
    description: Optional[str] = None
    file_path: str
    file_name: str
    file_size: Optional[int] = None
    file_type: Optional[str] = None
    category: str  # "regulations", "forms", "schedules", "schedules-academic", "schedules-exams", "schedules-defense", "syllabi", "guidelines", "other"
    version: Optional[str] = None
    author: Optional[str] = None
    order: int = 0
    is_active: bool = True
    is_published: bool = False


class DocumentCreate(DocumentBase):
    pass


class DocumentUpdate(BaseModel):
    @model_validator(mode="before")
    @classmethod
    def required_fields_cannot_be_null(cls, value):
        return reject_explicit_nulls(value, "title", "file_path", "file_name", "category", "order", "is_active", "is_published")


    title: Optional[str] = None
    description: Optional[str] = None
    file_path: Optional[str] = None
    file_name: Optional[str] = None
    file_size: Optional[int] = None
    file_type: Optional[str] = None
    category: Optional[str] = None
    version: Optional[str] = None
    author: Optional[str] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None
    is_published: Optional[bool] = None


class DocumentResponse(DocumentBase):
    id: int
    download_count: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
