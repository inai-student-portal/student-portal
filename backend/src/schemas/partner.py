from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class PartnerBase(BaseModel):
    title: str
    logo: Optional[str] = None
    short_desc: Optional[str] = None
    link: Optional[str] = None
    details: Optional[List[str]] = None
    order: int = 0
    is_active: bool = True


class PartnerCreate(PartnerBase):
    pass


class PartnerUpdate(BaseModel):
    title: Optional[str] = None
    logo: Optional[str] = None
    short_desc: Optional[str] = None
    link: Optional[str] = None
    details: Optional[List[str]] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None


class PartnerResponse(PartnerBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
