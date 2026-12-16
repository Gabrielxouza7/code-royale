"""
Round result model.
"""

# --- IMPORTS ---
from datetime import datetime
from sqlalchemy import UniqueConstraint
from sqlalchemy import text
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column
from src.models.base import Base
from uuid import UUID


# --- CODE ---
class RoundResult(Base):
    """
    How one player did in one round, whether they submitted or not.
    """

    __tablename__ = 'round_results'
    __table_args__ = (UniqueConstraint('round_id', 'player_id'),)

    id: Mapped[UUID] = mapped_column(
        primary_key=True, server_default=text('uuidv7()')
    )
    round_id: Mapped[UUID]
    player_id: Mapped[UUID] = mapped_column(index=True)
    language: Mapped[str | None]
    submitted_at: Mapped[datetime | None]
    auto_submitted: Mapped[bool]
    passed: Mapped[int | None]
    total: Mapped[int | None]
    position: Mapped[int | None]
    code_length: Mapped[int | None]
