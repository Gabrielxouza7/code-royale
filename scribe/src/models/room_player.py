"""
Room player model.
"""

# --- IMPORTS ---
from datetime import datetime
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column
from src.models.base import Base
from uuid import UUID


# --- CODE ---
class RoomPlayer(Base):
    """
    One stay of someone in a room, from joining to leaving.
    """

    __tablename__ = 'room_players'

    id: Mapped[UUID] = mapped_column(primary_key=True)
    room_id: Mapped[UUID] = mapped_column(index=True)
    visitor_id: Mapped[UUID | None] = mapped_column(index=True)
    joined_as: Mapped[str]
    joined_at: Mapped[datetime] = mapped_column(index=True)
    left_at: Mapped[datetime | None]
    leave_reason: Mapped[str | None]
