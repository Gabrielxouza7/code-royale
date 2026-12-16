"""
Language server events: published by the lsp service.
"""

# --- IMPORTS ---
from datetime import datetime
from pydantic import BaseModel
from typing import Literal
from uuid import UUID


# --- CODE ---
class LspSessionEnded(BaseModel):
    """
    A connection to the lsp service ended, refused ones included.
    """

    session_id: str
    player_id: UUID | None
    language: str | None
    outcome: Literal['ended', 'refused', 'failed']
    reason: str
    started_at: datetime
    ended_at: datetime
    setup_ms: int | None
    first_reply_ms: int | None
    messages_in: int
    messages_out: int
    messages_dropped: int
    active_sessions: int
