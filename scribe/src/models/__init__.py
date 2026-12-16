"""
Database models: importing this package registers every table.
"""

# --- IMPORTS ---
from src.models.dead_event import DeadEvent
from src.models.event import Event
from src.models.example_run import ExampleRun
from src.models.lsp_session import LspSession
from src.models.room import Room
from src.models.room_player import RoomPlayer
from src.models.round import Round
from src.models.round_result import RoundResult


# --- EXPORTS ---
__all__ = [
    'DeadEvent',
    'Event',
    'ExampleRun',
    'LspSession',
    'Room',
    'RoomPlayer',
    'Round',
    'RoundResult',
]
