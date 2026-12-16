"""
Game events written to the metrics tables.
"""

# --- IMPORTS ---
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.room import Room
from src.models.room_player import RoomPlayer
from src.schemas.game import PlayerJoined
from src.schemas.game import RoomCreated
from src.storage.base import Storage


# --- GLOBALS ---
rooms = Storage(Room)
room_players = Storage(RoomPlayer)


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


async def player_joined(session: AsyncSession, data: PlayerJoined) -> None:
    """
    Stores someone's arrival in a room.

    :param session: The event's session.
    :param data: The event's data.

    :return: None.
    """
    await room_players.add(session, {
        'id': data.player_id,
        'room_id': data.room_id,
        'visitor_id': data.visitor_id,
        'joined_as': data.joined_as,
        'joined_at': data.joined_at,
    })
