"""
Every event the scribe keeps, by name: its schema and how it is written.
"""

# --- IMPORTS ---
from src.handlers.game import room_created
from src.handlers.handler import Handler
from src.schemas.game import RoomCreated


# --- GLOBALS ---
HANDLERS: dict[str, Handler] = {
    'room.created': Handler(RoomCreated, room_created),
}
