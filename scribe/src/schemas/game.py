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


class PlayerLeft(BaseModel):
    """
    Someone left a room that stays: on purpose, or never came back.
    """

    player_id: UUID
    reason: Literal['leave', 'grace_expired']
    left_at: datetime


class RoomClosed(BaseModel):
    """
    A room went away: its last player left, or nobody came back.
    """

    room_id: UUID
    reason: Literal['empty', 'expired']
    closed_at: datetime


class RoundStarted(BaseModel):
    """
    A round started.
    """

    round_id: UUID
    room_id: UUID
    number: int
    challenge_id: str
    difficulty: Literal['easy', 'medium', 'hard']
    difficulties: list[str]
    time_limit_seconds: int
    players: int
    started_at: datetime
