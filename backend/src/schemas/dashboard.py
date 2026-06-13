from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class DashboardStats(BaseModel):
    """Dashboard statistics"""
    pages_count: int
    news_count: int
    events_count: int
    messages_count: int
    users_count: int
    views_count: int

    # Changes from previous period
    pages_change: str
    news_change: str
    events_change: str
    messages_change: str
    users_change: str
    views_change: str


class ActivityItem(BaseModel):
    """Recent activity item"""
    id: str  # Changed to string to support unique prefixed IDs like "news_1", "event_1"
    user: str
    action: str
    target: str
    time: str

    class Config:
        from_attributes = True


class MessagePreview(BaseModel):
    """Message preview for dashboard"""
    id: int
    name: str
    email: str
    subject: str
    time: str
    unread: bool

    class Config:
        from_attributes = True
