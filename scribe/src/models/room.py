"""
Room model.
"""

# --- IMPORTS ---
from datetime import datetime
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column
from src.models.base import Base
from uuid import UUID


# --- CODE ---
class Room(Base):
    """
    A room, from its creation to the moment it went away.
    """

    __tablename__ = 'rooms'

    id: Mapped[UUID] = mapped_column(primary_key=True)
    code: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(index=True)
    closed_at: Mapped[datetime | None]
    close_reason: Mapped[str | None]
