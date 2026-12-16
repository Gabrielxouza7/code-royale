"""
Language server session model.
"""

# --- IMPORTS ---
from datetime import datetime
from sqlalchemy.orm import Mapped
from sqlalchemy.orm import mapped_column
from src.models.base import Base
from uuid import UUID


# --- CODE ---
class LspSession(Base):
    """
    One connection of an editor to the lsp service, refused ones too.
    """

    __tablename__ = 'lsp_sessions'

    id: Mapped[str] = mapped_column(primary_key=True)
    player_id: Mapped[UUID | None] = mapped_column(index=True)
    language: Mapped[str | None]
    outcome: Mapped[str]
    reason: Mapped[str]
    started_at: Mapped[datetime] = mapped_column(index=True)
    ended_at: Mapped[datetime]
    setup_ms: Mapped[int | None]
    first_reply_ms: Mapped[int | None]
    messages_in: Mapped[int]
    messages_out: Mapped[int]
    messages_dropped: Mapped[int]
    active_sessions: Mapped[int]
