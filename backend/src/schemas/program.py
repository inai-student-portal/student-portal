from src.schemas._guards import reject_explicit_nulls
from pydantic import BaseModel, Field, model_validator
from typing import Optional, List, Dict, Any
from datetime import datetime


class ProgramBase(BaseModel):
    title: str
    slug: str
    description: str
    image: Optional[str] = None
    category: str  # "bachelor" or "master"
    hero_image: Optional[str] = None
    intro_text: Optional[str] = None
    career_text: Optional[str] = None
    conclusion_text: Optional[str] = None
    features: Optional[List[Dict[str, Any]]] = None
    skills: Optional[List[str]] = None
    curriculum: Optional[List[Dict[str, Any]]] = None
    order: int = 0
    is_active: bool = True
    is_published: bool = False


class ProgramCreate(ProgramBase):
    # URL may be generated from the title when the editor omits it.
    slug: Optional[str] = Field(default=None, min_length=1, max_length=200)


class ProgramUpdate(BaseModel):
    @model_validator(mode="before")
    @classmethod
    def required_fields_cannot_be_null(cls, value):
        return reject_explicit_nulls(value, "title", "description", "category", "order", "is_active", "is_published")


    title: Optional[str] = None
    slug: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = None
    image: Optional[str] = None
    category: Optional[str] = None
    hero_image: Optional[str] = None
    intro_text: Optional[str] = None
    career_text: Optional[str] = None
    conclusion_text: Optional[str] = None
    features: Optional[List[Dict[str, Any]]] = None
    skills: Optional[List[str]] = None
    curriculum: Optional[List[Dict[str, Any]]] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None
    is_published: Optional[bool] = None


class ProgramResponse(ProgramBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
