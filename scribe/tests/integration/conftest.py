"""
Shared fixtures for the tests that run against a real database.
"""

# --- IMPORTS ---
from collections.abc import Awaitable
from collections.abc import Callable
from collections.abc import Iterator
from datetime import UTC
from datetime import datetime
from sqlalchemy.ext.asyncio import create_async_engine
from src.clients.database import Database
from src.config import config
from src.models.base import Base
from typing import Any
from uuid import uuid4

import asyncio
import json
import pytest
import src.models  # noqa: F401


# --- GLOBALS ---
DATABASE_URL = config.DATABASE_URL.get_secret_value()

# the tests drop every table: refuse anything that is not a test database
if not DATABASE_URL.rsplit('/', 1)[-1].endswith('_test'):
    raise RuntimeError('integration tests only run on a *_test database')

Run = Callable[[Callable[[Database], Awaitable[None]]], None]


# --- HELPERS ---
def envelope(name: str, data: dict[str, Any], **fields: Any) -> bytes:
    """
    An event as a service publishes it.

    :param name: The event's name.
    :param data: The event's data.
    :param fields: Envelope fields to override, e.g. the id.

    :return: The published bytes.
    """
    event = {
        'id': str(uuid4()),
        'name': name,
        'version': 1,
        'source': 'test',
        'occurred_at': datetime.now(UTC).isoformat(),
        'data': data,
        **fields,
    }

    return json.dumps(event, default=str).encode()


class FakeDelivery:
    """
    A delivery that records what became of it.
    """

    def __init__(self, data: bytes, attempt: int = 1) -> None:
        """
        Wrap an event.

        :param data: The event as published.
        :param attempt: Which delivery this is.

        :return: None.
        """
        self.data = data
        self.attempt = attempt
        self.outcome: str | None = None
        self.delay: float | None = None

    async def ack(self) -> None:
        """Marks it as kept."""
        self.outcome = 'ack'

    async def retry(self, delay: float) -> None:
        """Hands it over again later."""
        self.outcome = 'retry'
        self.delay = delay

    async def drop(self) -> None:
        """Gives up on it."""
        self.outcome = 'drop'


async def _reset(create: bool) -> None:
    """
    Drops every table and, when asked, builds them all again.

    :param create: Whether to build the tables again.

    :return: None.
    """
    engine = create_async_engine(DATABASE_URL)

    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)

        if create:
            await connection.run_sync(Base.metadata.create_all)

    await engine.dispose()


# --- FIXTURES ---
@pytest.fixture
def run() -> Iterator[Run]:
    """
    Runs an async test body against freshly created, empty tables.

    The body receives a Database it can open sessions on.
    """

    def runner(body: Callable[[Database], Awaitable[None]]) -> None:
        async def main() -> None:
            await _reset(create=True)
            database = Database(DATABASE_URL)

            try:
                await body(database)
            finally:
                await database.close()
                await _reset(create=False)

        asyncio.run(main())

    yield runner
