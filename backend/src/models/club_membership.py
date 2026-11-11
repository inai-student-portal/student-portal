from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from datetime import datetime
from src.config.database import Base


class ClubMembership(Base):
    __tablename__ = "club_memberships"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    club_id = Column(Integer, ForeignKey("clubs.id"), nullable=False)
    contact = Column(String(128), nullable=True)  # Preferred Telegram or WhatsApp contact
    status = Column(String, default="active")  # "active", "pending", "left"
    joined_at = Column(DateTime, default=datetime.utcnow)
    left_at = Column(DateTime, nullable=True)
