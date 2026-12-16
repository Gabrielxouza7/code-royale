"""
Event model: every event received, as it came.
"""

# --- IMPORTS ---
from datetime import datetime
from sqlalchemy import func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column
from src.models.base import Base
from typing import Any
from uuid import UUID


# --- CODE ---
class Event(Base):
    """
    An event as published: the raw layer every other table derives from.
    """

    __tablename__ = 'events'

    id: Mapped[UUID] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(index=True)
    version: Mapped[int]
    source: Mapped[str]
    occurred_at: Mapped[datetime] = mapped_column(index=True)
    received_at: Mapped[datetime] = mapped_column(server_default=func.now())
    data: Mapped[dict[str, Any]] = mapped_column(JSONB)
