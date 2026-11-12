from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Literal
from datetime import datetime


Role = Literal["student", "teacher", "news_editor", "events_editor", "resume_moderator", "admin", "superadmin"]

class UserCreateAdmin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=72)
    full_name: str
    short_name: Optional[str] = None
    role: Role = "student"
    course: Optional[str] = None
    group: Optional[str] = None
    direction: Optional[str] = None
    is_active: bool = True


class UserUpdateAdmin(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    short_name: Optional[str] = None
    role: Optional[Role] = None
    course: Optional[str] = None
    group: Optional[str] = None
    direction: Optional[str] = None
    is_active: Optional[bool] = None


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
    leader_name: Optional[str] = None
    leader_role: Optional[str] = None
    leader_email: Optional[str] = None
    leader_image: Optional[str] = None
    is_active: Optional[bool] = None
