from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ClubResponse(BaseModel):
    id: int
    name: str
    slug: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    activities: Optional[List[str]] = None
    quote: Optional[str] = None
    image_url: Optional[str] = None
    benefits: Optional[List[str]] = None
    leader_teacher_id: Optional[int] = None
    leader_name: Optional[str] = None
    leader_role: Optional[str] = None
    leader_email: Optional[str] = None
    leader_image: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ClubMembershipResponse(BaseModel):
    id: int
    club_id: int
    club_name: str
    user_id: Optional[int] = None
    student_name: Optional[str] = None
    status: str
    joined_at: datetime
    contact: Optional[str] = None

    class Config:
        from_attributes = True


class JoinClubRequest(BaseModel):
    club_id: int
    contact: Optional[str] = None
