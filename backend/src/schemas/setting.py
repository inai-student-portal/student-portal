from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class SettingBase(BaseModel):
    key: str = Field(..., min_length=1, max_length=200)
    value: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None


class SettingCreate(SettingBase):
    """Schema for creating setting"""
    pass


class SettingUpdate(BaseModel):
    """Schema for updating setting - all fields optional except key"""
    value: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None


class SettingResponse(SettingBase):
    """Schema for setting response"""
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class SettingsBulkUpdate(BaseModel):
    """Schema for bulk updating settings"""
    settings: dict[str, str]  # key: value pairs
