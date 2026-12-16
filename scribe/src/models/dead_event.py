"""
Dead event model: what could not be kept, and why.
"""

# --- IMPORTS ---
from datetime import datetime
from sqlalchemy import func
from sqlalchemy import text
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column
from src.models.base import Base
from uuid import UUID


# --- CODE ---
class DeadEvent(Base):
    """
    An event that was invalid or failed every try, kept to look at later.
    """

    __tablename__ = 'dead_events'

    id: Mapped[UUID] = mapped_column(
        primary_key=True, server_default=text('uuidv7()')
    )
    payload: Mapped[str]
    error: Mapped[str]
    attempts: Mapped[int]
    failed_at: Mapped[datetime] = mapped_column(server_default=func.now())
