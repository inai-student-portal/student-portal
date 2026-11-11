"""Authenticated resume payloads and moderation contracts."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class ResumePayload(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    city: str = Field(min_length=2, max_length=120)
    linkedin: Optional[HttpUrl] = None
    github: Optional[HttpUrl] = None
    education: list[dict[str, str]] = Field(default_factory=list, max_length=20)
    projects: list[dict[str, str]] = Field(default_factory=list, max_length=30)
    experience: list[dict[str, str]] = Field(default_factory=list, max_length=30)
    skills: dict[str, str] = Field(default_factory=dict)
    consent_to_publish: bool = False


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    full_name: str
    city: str
    linkedin: Optional[str]
    github: Optional[str]
    education: list[dict[str, str]]
    projects: list[dict[str, str]]
    experience: list[dict[str, str]]
    skills: dict[str, str]
    status: str
    consent_to_publish: bool
    review_note: Optional[str]
    created_at: datetime
    updated_at: datetime


class ResumeReviewRequest(BaseModel):
    decision: str = Field(pattern="^(approve|reject)$")
    review_note: Optional[str] = Field(default=None, max_length=1500)
