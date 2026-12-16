"""
Game events: published by the backend as rooms and rounds go.
"""

# --- IMPORTS ---
from datetime import datetime
from pydantic import BaseModel
from uuid import UUID


# --- CODE ---
class RoomCreated(BaseModel):
    """
    A room was created.
    """

    room_id: UUID
    code: str
    created_at: datetime
