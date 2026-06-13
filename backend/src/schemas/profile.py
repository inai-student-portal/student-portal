from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class ProfileResponse(BaseModel):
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
    updated_at: datetime

    class Config:
        from_attributes = True


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    short_name: Optional[str] = None
    course: Optional[str] = None
    group: Optional[str] = None
    direction: Optional[str] = None
