from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Index, text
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

# Keep historical left/rejected rows while forbidding concurrent duplicate
# pending/active memberships. The database, not a pre-insert SELECT, enforces it.
Index(
    "uq_club_member_open_application",
    ClubMembership.user_id, ClubMembership.club_id,
    unique=True,
    postgresql_where=text("status IN ('pending', 'active')"),
    sqlite_where=text("status IN ('pending', 'active')"),
)
