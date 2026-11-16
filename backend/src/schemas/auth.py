from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Literal, Optional
from datetime import datetime


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    otp_code: Optional[str] = Field(default=None, pattern=r"^[0-9]{6}$")
    recovery_code: Optional[str] = Field(default=None, min_length=8, max_length=32)
    audience: Literal["student", "staff"] | None = None


class TokenResponse(BaseModel):
    access_token: Optional[str] = None
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    short_name: Optional[str] = None
    role: str
    course: Optional[str] = None
    group: Optional[str] = None
    direction: Optional[str] = None
    is_active: bool
    must_change_password: bool = False
    created_at: datetime

    class Config:
        from_attributes = True


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    short_name: Optional[str] = None
    role: str = "student"
    course: Optional[str] = None
    group: Optional[str] = None
    direction: Optional[str] = None


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=12, max_length=72)

    @field_validator("new_password")
    @classmethod
    def validate_password_bytes(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password exceeds 72 UTF-8 bytes")
        return value
