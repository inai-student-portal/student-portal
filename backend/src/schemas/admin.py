from src.schemas._guards import reject_explicit_nulls
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator
from typing import Optional, Literal
from datetime import datetime


AssignableRole = Literal["student", "news_editor", "news_contributor", "events_editor", "resume_moderator", "admin", "superadmin"]
Role = Literal[AssignableRole, "teacher"]

class UserCreateAdmin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=72)
    full_name: str
    short_name: Optional[str] = None
    role: AssignableRole = "student"
    course: Optional[str] = None
    group: Optional[str] = None
    direction: Optional[str] = None
    is_active: bool = True

    @field_validator("password")
    @classmethod
    def ensure_bcrypt_capacity(cls, password: str) -> str:
        if len(password.encode("utf-8")) > 72:
            raise ValueError("Password exceeds 72 UTF-8 bytes")
        return password


class UserUpdateAdmin(BaseModel):
    @model_validator(mode="before")
    @classmethod
    def required_fields_cannot_be_null(cls, value):
        return reject_explicit_nulls(value, "email", "full_name", "role", "is_active")


    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    short_name: Optional[str] = None
    role: Optional[Role] = None
    course: Optional[str] = None
    group: Optional[str] = None
    direction: Optional[str] = None
    is_active: Optional[bool] = None


class UserPasswordResetAdmin(BaseModel):
    """Explicit operator-assisted recovery; no unauthenticated reset endpoint."""
    operator_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=72)

    @field_validator("new_password")
    @classmethod
    def ensure_bcrypt_capacity(cls, password: str) -> str:
        # bcrypt silently truncates after 72 *bytes*, not Unicode characters.
        if len(password.encode("utf-8")) > 72:
            raise ValueError("Password exceeds 72 UTF-8 bytes")
        return password


class UserListResponse(BaseModel):
    id: int
    email: str
    full_name: str
    short_name: Optional[str] = None
    role: str
    course: Optional[str] = None
    group: Optional[str] = None
    direction: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ClubCreateAdmin(BaseModel):
    name: str
    slug: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    activities: Optional[list] = None
    quote: Optional[str] = None
    image_url: Optional[str] = None
    benefits: Optional[list] = None
    leader_teacher_id: Optional[int] = None
    leader_name: Optional[str] = None
    leader_role: Optional[str] = None
    leader_email: Optional[str] = None
    leader_image: Optional[str] = None
    is_active: bool = True


class ClubUpdateAdmin(BaseModel):
    name: Optional[str] = None
    slug: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    activities: Optional[list] = None
    quote: Optional[str] = None
    image_url: Optional[str] = None
    benefits: Optional[list] = None
    leader_teacher_id: Optional[int] = None
    leader_name: Optional[str] = None
    leader_role: Optional[str] = None
    leader_email: Optional[str] = None
    leader_image: Optional[str] = None
    is_active: Optional[bool] = None
