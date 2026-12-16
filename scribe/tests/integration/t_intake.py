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
from src.models.room import Room
from src.schemas.game import RoomCreated
from src.services.intake import Intake
from tests.integration.conftest import FakeDelivery
from tests.integration.conftest import Run
from tests.integration.conftest import envelope
from typing import Any
from uuid import uuid4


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


def test_keeps_a_payload_postgres_cannot_hold_as_dead(run: Run) -> None:
    async def body(database: Database) -> None:
        delivery = FakeDelivery(b'not json \x00')
        await Intake(database, HANDLERS).handle(delivery)

        [dead] = await rows(database, DeadEvent)

        assert delivery.outcome == 'drop'
        assert dead.payload == 'not json \ufffd'

    run(body)
