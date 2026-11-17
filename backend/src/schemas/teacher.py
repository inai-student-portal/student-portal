from src.schemas._guards import reject_explicit_nulls
from pydantic import BaseModel, EmailStr, model_validator
from typing import Optional, List, Dict, Any
from datetime import datetime


# Education entry structure
class EducationEntry(BaseModel):
    year: str
    institution: str
    degree: str


# Qualification entry structure
class QualificationEntry(BaseModel):
    year: str
    place: str
    topic: str


# Base schema
class TeacherBase(BaseModel):
    full_name: str
    short_name: Optional[str] = None
    role: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    photo: Optional[str] = None
    academic_title: Optional[str] = None
    degree: Optional[str] = None
    education: Optional[List[Dict[str, str]]] = None
    qualifications: Optional[List[Dict[str, str]]] = None
    achievements: Optional[List[str]] = None
    category: str  # "leadership", "teacher", "staff", "project_bureau"
    order: Optional[int] = 0


# Create schema
class TeacherCreate(TeacherBase):
    pass


# Update schema
class TeacherUpdate(BaseModel):
    @model_validator(mode="before")
    @classmethod
    def required_fields_cannot_be_null(cls, value):
        return reject_explicit_nulls(value, "full_name", "category", "order", "is_active")


    full_name: Optional[str] = None
    short_name: Optional[str] = None
    role: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    photo: Optional[str] = None
    academic_title: Optional[str] = None
    degree: Optional[str] = None
    education: Optional[List[Dict[str, str]]] = None
    qualifications: Optional[List[Dict[str, str]]] = None
    achievements: Optional[List[str]] = None
    category: Optional[str] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None


# Response schema
class TeacherResponse(TeacherBase):
    id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# List item schema (for listing)
class TeacherListItem(BaseModel):
    id: int
    full_name: str
    role: Optional[str]
    email: Optional[str]
    photo: Optional[str]
    category: str
    order: int
    is_active: bool

    class Config:
        from_attributes = True
