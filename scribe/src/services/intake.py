"""
Intake: keeps each event the broker hands over, exactly once.
"""

# --- IMPORTS ---
from asyncio import Event as Signal
from asyncio import wait_for
from contextlib import suppress
from pydantic import ValidationError
from src.clients.broker import Delivery
from src.clients.database import Database
from src.err.invalid_event_error import InvalidEventError
from src.err.scribe_error import ScribeError
from src.handlers.handler import Handler
from src.models.dead_event import DeadEvent
from src.models.event import Event
from src.schemas.envelope import Envelope
from src.storage.base import Storage
from time import perf_counter
from typing import Any
from typing import Protocol

import logging


# --- GLOBALS ---
logger = logging.getLogger(__name__)

# how long to wait before each new try, in seconds: about 34 minutes in all
RETRY_DELAYS = [1, 5, 15, 30, 60, 120, 300, 600, 900]

# past the last try, the event is kept as dead
MAX_ATTEMPTS = len(RETRY_DELAYS) + 1

# events taken at once, and how long to wait for one
BATCH = 50
WAIT_SECONDS = 1.0

# how long to wait after the broker failed, before reading again
PAUSE_SECONDS = 5.0


# --- CODE ---
class Source(Protocol):
    """
    Where the deliveries come from.
    """

    async def fetch(self, batch: int, wait: float) -> list[Any]:
        """
        Takes the next deliveries.

        :param batch: The most to take at once.
        :param wait: How long to wait for one, in seconds.

        :return: The deliveries.
        """


class Intake:
    """
    Validates each event, keeps it raw and writes what it tells, in one
    transaction; a failure is tried again, then kept as dead.
    """

    def __init__(
        self, database: Database, handlers: dict[str, Handler]
    ) -> None:
        """
        Initialize the intake.

        :param database: Where the events are kept.
        :param handlers: How each event is written, by name.

        :return: None.
        """
        self._database = database
        self._handlers = handlers
        self._events = Storage(Event)
        self._dead = Storage(DeadEvent)


    async def run(self, source: Source, stop: Signal) -> None:
        """
        Keeps the events of a source until asked to stop.

        :param source: Where the deliveries come from.
        :param stop: Set to stop after the current batch.

        :return: None.
        """
        while not stop.is_set():
            try:
                for delivery in await source.fetch(BATCH, WAIT_SECONDS):
                    await self.handle(delivery)

            # the broker failed, e.g. while it restarts: what was not acked
            # comes back on its own, so read again after a while
            except Exception:
                logger.exception('intake_failed')

                with suppress(TimeoutError):
                    await wait_for(stop.wait(), PAUSE_SECONDS)


    async def handle(self, delivery: Delivery) -> None:
        """
        Keeps one event, and logs what became of it.

        :param delivery: The event, as the broker handed it over.

        :return: None.
        """
        started = perf_counter()
        fields: dict[str, Any] = {'attempt': delivery.attempt}

        try:
            event = self._envelope(delivery.data)
            fields.update(event_name=event.name, event_id=str(event.id))

            fields['outcome'] = await self._keep(event)
            await delivery.ack()

        # failed in a way the scribe knows: it says whether to try again
        except ScribeError as error:
            fields.update(await self._fail(delivery, error, error.RETRY))

        # a bug: never worth trying again as is
        except Exception as error:
            logger.exception('event_bug', extra=fields)
            fields.update(await self._fail(delivery, error, retry=False))

        fields['duration_ms'] = round((perf_counter() - started) * 1000)
        logger.log(fields.pop('level', logging.INFO), 'event', extra=fields)


    def _envelope(self, payload: bytes) -> Envelope:
        """
        Reads the envelope of an event.

        :param payload: The event as published.

        :raises InvalidEventError: If it is not json or not an envelope.

        :return: The envelope.
        """
        try:
            return Envelope.model_validate_json(payload)

        # nothing a retry would fix
        except ValidationError as error:
            raise InvalidEventError(str(error)) from error


    def _data(self, event: Envelope) -> tuple[Handler, Any]:
        """
        Finds how an event is written, and reads its data.

        :param event: The envelope.

        :raises InvalidEventError: If no handler knows its name, or the data
            does not match its schema.

        :return: The handler and the validated data.
        """
        try:
            handler = self._handlers[event.name]

            return handler, handler.schema.model_validate(event.data)

        # nothing a retry would fix
        except (ValidationError, KeyError) as error:
            raise InvalidEventError(str(error)) from error


    async def _keep(self, event: Envelope) -> str:
        """
        Keeps the raw event and what it tells, whole or not at all.

        :param event: The envelope.

        :return: The outcome: kept, or duplicate.
        """
        handler, data = self._data(event)

        async with self._database.session() as session:

            # kept before: a repeated publish or delivery
            if not await self._events.add(session, event.model_dump()):
                return 'duplicate'

            await handler.write(session, data)

        return 'kept'


    async def _fail(
        self, delivery: Delivery, error: Exception, retry: bool
    ) -> dict[str, Any]:
        """
        Tries the event again later, or keeps it as dead.

        :param delivery: The event, as the broker handed it over.
        :param error: What went wrong.
        :param retry: Whether trying again may help.

        :return: The fields to log: the outcome and why.
        """
        fields = {
            'error': type(error).__name__,
            'details': str(error),
            'level': getattr(error, 'LOG_LEVEL', logging.ERROR),
        }

        # worth another try, and tries are left
        if retry and delivery.attempt < MAX_ATTEMPTS:
            await delivery.retry(RETRY_DELAYS[delivery.attempt - 1])
            return {**fields, 'outcome': 'retry'}

        # kept as dead: if even that fails, the broker hands it over again
        payload = delivery.data.decode(errors='replace')

        try:
            async with self._database.session() as session:
                await self._dead.add(session, {
                    'payload': storable(payload),
                    'error': storable(f'{type(error).__name__}: {error}'),
                    'attempts': delivery.attempt,
                })

        except ScribeError as dead_error:
            await delivery.retry(RETRY_DELAYS[-1])
            return {
                **fields, 'outcome': 'retry', 'dead_error': str(dead_error)
            }

        await delivery.drop()

        return {**fields, 'outcome': 'dead'}


def storable(text: str) -> str:
    """
    Text a postgres column can hold: a NUL character never can.

    :param text: The text.

    :return: The text, each NUL shown as the replacement character.
    """
    return text.replace('\x00', '\ufffd')
