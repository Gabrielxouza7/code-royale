"""
Example run model.
"""

# --- IMPORTS ---
from datetime import datetime
from sqlalchemy import text
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column
from src.models.base import Base
from uuid import UUID


# --- CODE ---
class ExampleRun(Base):
    """
    One run of a player's code against a round's examples.
    """

    __tablename__ = 'example_runs'

    id: Mapped[UUID] = mapped_column(
        primary_key=True, server_default=text('uuidv7()')
    )
    round_id: Mapped[UUID] = mapped_column(index=True)
    player_id: Mapped[UUID] = mapped_column(index=True)
    language: Mapped[str]
    ran_at: Mapped[datetime]
