"""
Game events: published by the backend as rooms and rounds go.
"""

# --- IMPORTS ---
from datetime import datetime
from pydantic import BaseModel
from typing import Literal
from uuid import UUID


# --- CODE ---
class RoomCreated(BaseModel):
    """
    A room was created.
    """

    room_id: UUID
    code: str
    created_at: datetime


class PlayerJoined(BaseModel):
    """
    Someone joined a room: as its host, in the lobby, or mid round.
    """

    player_id: UUID
    room_id: UUID
    visitor_id: UUID | None
    joined_as: Literal['host', 'player', 'late']
    joined_at: datetime
