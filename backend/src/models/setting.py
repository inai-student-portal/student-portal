from sqlalchemy import Column, Integer, String, Text, DateTime
from datetime import datetime
from src.config.database import Base


class Setting(Base):
    __tablename__ = "settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, unique=True, nullable=False, index=True)
    value = Column(Text, nullable=True)
    category = Column(String, nullable=True)  # contacts, social, general, etc.
    description = Column(Text, nullable=True)  # What this setting is for

    # Metadata
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
