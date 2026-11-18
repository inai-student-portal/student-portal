from src.schemas._guards import reject_explicit_nulls
from pydantic import BaseModel, model_validator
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
    @model_validator(mode="before")
    @classmethod
    def required_fields_cannot_be_null(cls, value):
        return reject_explicit_nulls(value, "title", "order", "is_active")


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
