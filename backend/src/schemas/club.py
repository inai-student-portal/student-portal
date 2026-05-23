from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class ClubResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    category: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ClubMembershipResponse(BaseModel):
    id: int
    club_id: int
    club_name: str
    status: str
    joined_at: datetime

    class Config:
        from_attributes = True


class JoinClubRequest(BaseModel):
    club_id: int
