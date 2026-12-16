"""
Game events written to the metrics tables.
"""

# --- IMPORTS ---
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.room import Room
from src.schemas.game import RoomCreated
from src.storage.base import Storage


# --- GLOBALS ---
rooms = Storage(Room)


# --- CODE ---
async def room_created(session: AsyncSession, data: RoomCreated) -> None:
    """
    Stores a new room.

    :param session: The event's session.
    :param data: The event's data.

    :return: None.
    """
    await rooms.add(session, {
        'id': data.room_id,
        'code': data.code,
        'created_at': data.created_at,
    })
