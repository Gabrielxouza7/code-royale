"""
Database models: importing this package registers every table.
"""

# --- IMPORTS ---
from src.models.dead_event import DeadEvent
from src.models.event import Event
from src.models.room import Room
from src.models.room_player import RoomPlayer
from src.models.round import Round


# --- EXPORTS ---
__all__ = [
    'DeadEvent',
    'Event',
    'Room',
    'RoomPlayer',
    'Round',
]
