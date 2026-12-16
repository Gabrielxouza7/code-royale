"""
Intake: each event kept exactly once, retried, or kept as dead.
"""

# --- IMPORTS ---
from datetime import UTC
from datetime import datetime
from sqlalchemy import select
from src.clients.database import Database
from src.handlers import HANDLERS
from src.handlers.handler import Handler
from src.models.base import Base
from src.models.dead_event import DeadEvent
from src.models.event import Event
from src.models.example_run import ExampleRun
from src.models.lsp_session import LspSession
from src.models.room import Room
from src.models.room_player import RoomPlayer
from src.models.round import Round
from src.models.round_result import RoundResult
from src.schemas.game import RoomCreated
from src.services.intake import MAX_ATTEMPTS
from src.services.intake import RETRY_DELAYS
from src.services.intake import Intake
from tests.integration.conftest import FakeDelivery
from tests.integration.conftest import Run
from tests.integration.conftest import envelope
from typing import Any
from uuid import uuid4

import logging
import pytest


# --- GLOBALS ---
NOW = datetime(2026, 11, 8, 12, 0, tzinfo=UTC)


# --- HELPERS ---
async def rows[Model: Base](
    database: Database, model: type[Model]
) -> list[Model]:
    """
    Every row of a table.

    :param database: The database.
    :param model: The table's model.

    :return: The rows.
    """
    async with database.session() as session:
        return list((await session.execute(select(model))).scalars())


async def deliver(
    intake: Intake, name: str, data: dict[str, Any], attempt: int = 1
) -> FakeDelivery:
    """
    Hands an event over to the intake.

    :param intake: The intake.
    :param name: The event's name.
    :param data: The event's data.
    :param attempt: Which delivery this is.

    :return: The delivery, with what became of it.
    """
    delivery = FakeDelivery(envelope(name, data), attempt)
    await intake.handle(delivery)

    return delivery


def room(room_id: Any) -> dict[str, Any]:
    """The data of a room.created."""
    return {'room_id': room_id, 'code': 'ABCDE', 'created_at': NOW}


def join(player_id: Any, room_id: Any, **fields: Any) -> dict[str, Any]:
    """The data of a player.joined."""
    return {
        'player_id': player_id,
        'room_id': room_id,
        'visitor_id': None,
        'joined_as': 'player',
        'joined_at': NOW,
        **fields,
    }


def started(round_id: Any, room_id: Any) -> dict[str, Any]:
    """The data of a round.started."""
    return {
        'round_id': round_id,
        'room_id': room_id,
        'number': 1,
        'challenge_id': 'sum',
        'difficulty': 'easy',
        'difficulties': ['easy', 'medium'],
        'time_limit_seconds': 300,
        'players': 2,
        'started_at': NOW,
    }


def left(player_id: Any, reason: str) -> dict[str, Any]:
    """The data of a player.left."""
    return {'player_id': player_id, 'reason': reason, 'left_at': NOW}


def closed(room_id: Any) -> dict[str, Any]:
    """The data of a room.closed."""
    return {'room_id': room_id, 'reason': 'empty', 'closed_at': NOW}


def finished(round_id: Any, room_id: Any, *players: Any) -> dict[str, Any]:
    """The data of a round.finished, nobody having submitted."""
    return {
        **started(round_id, room_id),
        'ended_at': NOW,
        'end_reason': 'time_up',
        'results': [{
            'player_id': player_id,
            'language': None,
            'submitted_at': None,
            'auto_submitted': False,
            'passed': None,
            'total': None,
            'position': None,
            'code_length': None,
        } for player_id in players],
    }


# --- TESTS ---
def test_keeps_an_event_and_what_it_tells(run: Run) -> None:
    async def body(database: Database) -> None:
        room_id = uuid4()
        delivery = await deliver(
            Intake(database, HANDLERS), 'room.created', room(room_id)
        )

        assert delivery.outcome == 'ack'
        assert [event.name for event in await rows(database, Event)] == [
            'room.created'
        ]
        assert [r.id for r in await rows(database, Room)] == [room_id]

    run(body)


def test_keeps_a_repeated_event_once(run: Run) -> None:
    async def body(database: Database) -> None:
        intake = Intake(database, HANDLERS)
        payload = envelope('room.created', room(uuid4()))

        first, again = FakeDelivery(payload), FakeDelivery(payload)
        await intake.handle(first)
        await intake.handle(again)

        assert (first.outcome, again.outcome) == ('ack', 'ack')
        assert len(await rows(database, Event)) == 1
        assert len(await rows(database, Room)) == 1

    run(body)


def test_retries_an_event_that_arrives_before_what_it_needs(
    run: Run,
) -> None:
    async def body(database: Database) -> None:
        intake = Intake(database, HANDLERS)
        player_id = uuid4()
        payload = envelope('player.left', left(player_id, 'leave'))

        # the leaving lands before the joining
        early = FakeDelivery(payload)
        await intake.handle(early)

        assert (early.outcome, early.delay) == ('retry', RETRY_DELAYS[0])
        assert await rows(database, Event) == []

        # once the stay is there, the next try ends it
        await deliver(intake, 'player.joined', join(player_id, uuid4()))
        later = FakeDelivery(payload, attempt=2)
        await intake.handle(later)

        [stay] = await rows(database, RoomPlayer)

        assert later.outcome == 'ack'
        assert stay.leave_reason == 'leave'

    run(body)


def test_writes_a_whole_game(run: Run) -> None:
    async def body(database: Database) -> None:
        intake = Intake(database, HANDLERS)
        room_id, round_id = uuid4(), uuid4()
        ana, bob, caio = uuid4(), uuid4(), uuid4()
        visitor = uuid4()

        await deliver(intake, 'room.created', room(room_id))
        await deliver(intake, 'player.joined', join(
            ana, room_id, joined_as='host', visitor_id=visitor
        ))
        await deliver(intake, 'player.joined', join(bob, room_id))
        await deliver(intake, 'player.joined', join(caio, room_id))
        await deliver(intake, 'round.started', started(round_id, room_id))

        for _ in range(2):
            await deliver(intake, 'examples.ran', {
                'round_id': round_id,
                'player_id': ana,
                'language': 'python',
                'ran_at': NOW,
            })

        await deliver(intake, 'round.finished', {
            **started(round_id, room_id),
            'ended_at': NOW,
            'end_reason': 'everyone_judged',
            'results': [{
                'player_id': ana,
                'language': 'python',
                'submitted_at': NOW,
                'auto_submitted': False,
                'passed': 4,
                'total': 4,
                'position': 1,
                'code_length': 37,
            }, {
                'player_id': bob,
                'language': None,
                'submitted_at': None,
                'auto_submitted': False,
                'passed': None,
                'total': None,
                'position': None,
                'code_length': None,
            }],
        })
        await deliver(intake, 'player.left', {
            'player_id': bob,
            'reason': 'leave',
            'left_at': NOW,
        })
        await deliver(intake, 'room.closed', {
            'room_id': room_id,
            'reason': 'empty',
            'closed_at': NOW,
        })

        [stored] = await rows(database, Round)
        results = {r.player_id: r for r in await rows(database, RoundResult)}
        stays = {p.id: p for p in await rows(database, RoomPlayer)}
        [closed] = await rows(database, Room)

        assert (stored.end_reason, stored.difficulties) == (
            'everyone_judged', ['easy', 'medium']
        )
        assert (results[ana].position, results[ana].passed) == (1, 4)
        assert results[bob].submitted_at is None
        assert len(await rows(database, ExampleRun)) == 2
        assert stays[ana].visitor_id == visitor
        assert stays[bob].leave_reason == 'leave'
        assert stays[caio].leave_reason == 'room_closed'
        assert closed.close_reason == 'empty'
        assert len(await rows(database, Event)) == 10

    run(body)


def test_keeps_a_language_server_session(run: Run) -> None:
    async def body(database: Database) -> None:
        delivery = await deliver(
            Intake(database, HANDLERS),
            'lsp.session.ended',
            {
                'session_id': 'a1b2c3',
                'player_id': None,
                'language': None,
                'outcome': 'refused',
                'reason': 'bad_ticket',
                'started_at': NOW,
                'ended_at': NOW,
                'setup_ms': None,
                'first_reply_ms': None,
                'messages_in': 0,
                'messages_out': 0,
                'messages_dropped': 0,
                'active_sessions': 3,
            },
        )

        [stored] = await rows(database, LspSession)

        assert delivery.outcome == 'ack'
        assert (stored.id, stored.reason) == ('a1b2c3', 'bad_ticket')

    run(body)


def test_keeps_invalid_events_as_dead_at_once(run: Run) -> None:
    async def body(database: Database) -> None:
        intake = Intake(database, HANDLERS)
        deliveries = [
            FakeDelivery(b'not json'),
            FakeDelivery(envelope('room.renamed', {})),
            FakeDelivery(envelope('room.created', {'code': 'ABCDE'})),
        ]

        for delivery in deliveries:
            await intake.handle(delivery)

        dead = await rows(database, DeadEvent)

        assert [d.outcome for d in deliveries] == ['drop'] * 3
        assert {d.payload for d in dead} == {
            delivery.data.decode() for delivery in deliveries
        }
        assert all('InvalidEventError' in d.error for d in dead)

    run(body)


def test_gives_up_after_the_last_try(run: Run) -> None:
    async def body(database: Database) -> None:
        intake = Intake(database, HANDLERS)

        # its stay never arrives
        delivery = await deliver(
            intake,
            'player.left',
            left(uuid4(), 'leave'),
            attempt=MAX_ATTEMPTS,
        )

        [dead] = await rows(database, DeadEvent)

        assert delivery.outcome == 'drop'
        assert (dead.attempts, dead.error.split(':')[0]) == (
            MAX_ATTEMPTS, 'NotRecordedYetError'
        )

    run(body)


def test_keeps_an_event_a_bug_broke_as_dead_at_once(run: Run) -> None:
    async def body(database: Database) -> None:

        async def broken(session: Any, data: Any) -> None:
            raise RuntimeError('a bug')

        intake = Intake(database, {
            'room.created': Handler(RoomCreated, broken)
        })

        delivery = await deliver(intake, 'room.created', room(uuid4()))

        [dead] = await rows(database, DeadEvent)

        assert delivery.outcome == 'drop'
        assert dead.error == 'RuntimeError: a bug'
        assert await rows(database, Event) == []

    run(body)


def test_keeps_a_room_whose_earlier_events_were_lost(run: Run) -> None:
    async def body(database: Database) -> None:
        intake = Intake(database, HANDLERS)
        room_id, round_id, ana = uuid4(), uuid4(), uuid4()

        # neither the room, the joining nor the start ever arrived
        outcomes = [
            (await deliver(intake, name, data)).outcome
            for name, data in [
                ('examples.ran', {
                    'round_id': round_id,
                    'player_id': ana,
                    'language': 'python',
                    'ran_at': NOW,
                }),
                ('round.finished', finished(round_id, room_id, ana)),
            ]
        ]

        assert outcomes == ['ack', 'ack']
        assert [r.id for r in await rows(database, Round)] == [round_id]
        assert [r.player_id for r in await rows(database, RoundResult)] == [
            ana
        ]
        assert len(await rows(database, ExampleRun)) == 1

    run(body)


def test_a_leaving_wins_over_the_room_closing_first(run: Run) -> None:
    async def body(database: Database) -> None:
        intake = Intake(database, HANDLERS)
        room_id, ana, bob = uuid4(), uuid4(), uuid4()

        await deliver(intake, 'room.created', room(room_id))
        await deliver(intake, 'player.joined', join(ana, room_id))
        await deliver(intake, 'player.joined', join(bob, room_id))
        await deliver(intake, 'player.left', left(bob, 'grace_expired'))

        # the closing lands before ana's leaving
        await deliver(intake, 'room.closed', closed(room_id))
        await deliver(intake, 'player.left', left(ana, 'leave'))
        await deliver(intake, 'player.left', left(bob, 'leave'))

        stays = {p.id: p for p in await rows(database, RoomPlayer)}

        assert stays[ana].leave_reason == 'leave'
        assert stays[bob].leave_reason == 'grace_expired'

    run(body)


def test_closing_a_room_ends_the_round_left_open(run: Run) -> None:
    async def body(database: Database) -> None:
        intake = Intake(database, HANDLERS)
        room_id, open_round, done = uuid4(), uuid4(), uuid4()

        await deliver(intake, 'room.created', room(room_id))
        await deliver(intake, 'round.finished', finished(done, room_id))
        await deliver(intake, 'round.started', started(open_round, room_id))
        await deliver(intake, 'room.closed', closed(room_id))

        ends = {r.id: r.end_reason for r in await rows(database, Round)}

        assert ends == {done: 'time_up', open_round: 'room_closed'}

        # its own end, landing late, still wins
        await deliver(intake, 'round.finished', finished(open_round, room_id))

        ends = {r.id: r.end_reason for r in await rows(database, Round)}

        assert ends[open_round] == 'time_up'

    run(body)


def test_keeps_a_payload_postgres_cannot_hold_as_dead(run: Run) -> None:
    async def body(database: Database) -> None:
        delivery = FakeDelivery(b'not json \x00')
        await Intake(database, HANDLERS).handle(delivery)

        [dead] = await rows(database, DeadEvent)

        assert delivery.outcome == 'drop'
        assert dead.payload == 'not json \ufffd'

    run(body)


def test_logs_which_event_failed(
    run: Run, caplog: pytest.LogCaptureFixture
) -> None:
    async def body(database: Database) -> None:
        payload = envelope('player.left', left(uuid4(), 'leave'))
        await Intake(database, HANDLERS).handle(FakeDelivery(payload))

    with caplog.at_level(logging.INFO):
        run(body)

    [record] = [r for r in caplog.records if r.getMessage() == 'event']
    fields = vars(record)

    assert (fields['event_name'], fields['outcome']) == (
        'player.left', 'retry'
    )
    assert fields['event_id']
