"""
Round model.
"""

# --- IMPORTS ---
from datetime import datetime
from sqlalchemy import ARRAY
from sqlalchemy import Text
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column
from src.models.base import Base
from uuid import UUID


# --- CODE ---
class Round(Base):
    """
    A round: one challenge against the clock, in a room.
    """

    __tablename__ = 'rounds'

    id: Mapped[UUID] = mapped_column(primary_key=True)
    room_id: Mapped[UUID] = mapped_column(index=True)
    number: Mapped[int]
    challenge_id: Mapped[str] = mapped_column(index=True)
    difficulty: Mapped[str]
    difficulties: Mapped[list[str]] = mapped_column(ARRAY(Text))
    time_limit_seconds: Mapped[int]
    players: Mapped[int]
    started_at: Mapped[datetime] = mapped_column(index=True)
    ended_at: Mapped[datetime | None]
    end_reason: Mapped[str | None]
