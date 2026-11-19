from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, JSON
from datetime import datetime
from src.config.database import Base


class Club(Base):
    __tablename__ = "clubs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False, index=True)
    slug = Column(String, unique=True, nullable=True, index=True)  # URL-friendly identifier
    description = Column(Text, nullable=True)
    category = Column(String, nullable=True)  # "academic", "sports", "social", etc.

    # Detailed information
    activities = Column(JSON, nullable=True)  # List of activities
    quote = Column(Text, nullable=True)  # Why join quote
    image_url = Column(String, nullable=True)  # Club image
    benefits = Column(JSON, nullable=True)  # List of benefits

    # Leader information
    leader_teacher_id = Column(Integer, nullable=True)
    leader_name = Column(String, nullable=True)
    leader_role = Column(String, nullable=True)
    leader_email = Column(String, nullable=True)
    leader_image = Column(String, nullable=True)

    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
