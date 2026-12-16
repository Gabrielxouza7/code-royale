"""
Database models: importing this package registers every table.
"""

# --- IMPORTS ---
from src.models.dead_event import DeadEvent
from src.models.event import Event


# --- EXPORTS ---
__all__ = [
    'DeadEvent',
    'Event',
]
