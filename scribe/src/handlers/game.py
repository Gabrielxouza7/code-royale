"""
Game events written to the metrics tables.
"""

# --- IMPORTS ---
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.example_run import ExampleRun
from src.models.room import Room
from src.models.room_player import RoomPlayer
from src.models.round import Round
from src.models.round_result import RoundResult
from src.schemas.game import ExamplesRan
from src.schemas.game import PlayerJoined
from src.schemas.game import PlayerLeft
from src.schemas.game import RoomClosed
from src.schemas.game import RoomCreated
from src.schemas.game import RoundFinished
from src.schemas.game import RoundStarted
from src.storage.base import Storage


# --- GLOBALS ---
# why a stay or a round ends when its room goes away first
ROOM_CLOSED = 'room_closed'

rooms = Storage(Room)
room_players = Storage(RoomPlayer)
rounds = Storage(Round)
round_results = Storage(RoundResult)
example_runs = Storage(ExampleRun)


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


async def player_left(session: AsyncSession, data: PlayerLeft) -> None:
    """
    Ends someone's stay in a room; their own leaving wins over the room's
    closing, which may have landed first.

    :param session: The event's session.
    :param data: The event's data.

    :return: None.
    """
    values = {'left_at': data.left_at, 'leave_reason': data.reason}

    # ended by the room's closing first: the real leaving replaces it
    replaced = await room_players.set_where(
        session,
        values,
        RoomPlayer.id == data.player_id,
        RoomPlayer.leave_reason == ROOM_CLOSED,
    )

    if not replaced:
        await room_players.fill(session, data.player_id, values)


async def room_closed(session: AsyncSession, data: RoomClosed) -> None:
    """
    Closes a room, and every stay and round still open in it.

    :param session: The event's session.
    :param data: The event's data.

    :return: None.
    """
    await rooms.fill(session, data.room_id, {
        'closed_at': data.closed_at,
        'close_reason': data.reason,
    })

    # stays already ended keep their own end
    await room_players.fill_where(
        session,
        {'left_at': data.closed_at, 'leave_reason': ROOM_CLOSED},
        RoomPlayer.room_id == data.room_id,
    )

    # gone mid round: the round never finishes otherwise
    await rounds.fill_where(
        session,
        {'ended_at': data.closed_at, 'end_reason': ROOM_CLOSED},
        Round.room_id == data.room_id,
    )


async def round_started(session: AsyncSession, data: RoundStarted) -> None:
    """
    Stores a round that started.

    :param session: The event's session.
    :param data: The event's data.

    :return: None.
    """
    await rounds.add(session, round_row(data))


async def round_finished(session: AsyncSession, data: RoundFinished) -> None:
    """
    Stores how a round ended and how everyone did in it.

    :param session: The event's session.
    :param data: The event's data.

    :return: None.
    """
    # added here too when its start never landed
    await rounds.upsert(
        session,
        {
            **round_row(data),
            'ended_at': data.ended_at,
            'end_reason': data.end_reason,
        },
        changes=['ended_at', 'end_reason'],
    )

    await round_results.add_many(session, [
        {'round_id': data.round_id, **result.model_dump()}
        for result in data.results
    ])


async def examples_ran(session: AsyncSession, data: ExamplesRan) -> None:
    """
    Stores a run of the examples.

    :param session: The event's session.
    :param data: The event's data.

    :return: None.
    """
    await example_runs.add(session, data.model_dump())


def round_row(data: RoundStarted) -> dict[str, object]:
    """
    The row of a round, from the event of its start.

    :param data: The event's data.

    :return: The row, without its end.
    """
    return {
        'id': data.round_id,
        'room_id': data.room_id,
        'number': data.number,
        'challenge_id': data.challenge_id,
        'difficulty': data.difficulty,
        'difficulties': data.difficulties,
        'time_limit_seconds': data.time_limit_seconds,
        'players': data.players,
        'started_at': data.started_at,
    }
