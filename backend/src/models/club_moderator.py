from sqlalchemy import Column, ForeignKey, Integer

from src.config.database import Base


class ClubModerator(Base):
    __tablename__ = "club_moderators"

    club_id = Column(Integer, ForeignKey("clubs.id", ondelete="CASCADE"), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
