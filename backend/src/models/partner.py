from sqlalchemy import Column, Integer, String, Text, Boolean, JSON
from sqlalchemy.sql import func
from sqlalchemy.types import DateTime
from src.config.database import Base


class Partner(Base):
    __tablename__ = "partners"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    logo = Column(String, nullable=True)
    short_desc = Column(Text, nullable=True)
    link = Column(String, nullable=True)
    details = Column(JSON, nullable=True)  # Array of strings
    order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
