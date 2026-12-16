"""
Broker: a JetStream stream and its durable consumer, against real NATS.
"""

# --- IMPORTS ---
from collections.abc import Awaitable
from collections.abc import Callable
from nats.js.api import StreamConfig
from nats.js.client import JetStreamContext
from nats.js.errors import NotFoundError
from src.clients.broker import Broker
from src.clients.broker import Stream
from src.config import config
from uuid import uuid4

import asyncio
import nats
import pytest


# --- HELPERS ---
def with_broker(
    body: Callable[[Broker, JetStreamContext, str], Awaitable[None]],
) -> None:
    """
    Runs a test body against a stream only it uses, deleted after.

    :param body: Receives the connected broker, a client to publish with,
        and the subject prefix of the stream.

    :return: None.
    """

    async def main() -> None:
        prefix = f'test.{uuid4().hex}'
        stream = Stream(
            name=f'TEST_{uuid4().hex}',
            subject=f'{prefix}.>',
            consumer='scribe',
            ack_wait=5,
        )
        broker = Broker(config.NATS_URL, stream)
        client = await nats.connect(config.NATS_URL)
        jetstream = client.jetstream()

        # what the broker's own setup does before the scribe starts
        await jetstream.add_stream(StreamConfig(
            name=stream.name,
            subjects=[stream.subject],
            max_age=60,
            max_bytes=1024 * 1024,
            duplicate_window=60,
        ))

        try:
            await broker.connect()
            await body(broker, jetstream, prefix)
        finally:
            await broker.close()
            await jetstream.delete_stream(stream.name)
            await client.close()

    asyncio.run(main())


# --- TESTS ---
def test_hands_an_event_over_until_it_is_acked() -> None:
    async def body(broker: Broker, js: JetStreamContext, prefix: str) -> None:
        await js.publish(f'{prefix}.room.created', b'{"a": 1}')

        [first] = await broker.fetch(10, 2)
        await first.retry(0)
        [again] = await broker.fetch(10, 2)
        await again.ack()

        assert (first.data, first.attempt, again.attempt) == (
            b'{"a": 1}', 1, 2
        )
        assert await broker.fetch(10, 1) == []

    with_broker(body)


def test_drops_an_event_for_good() -> None:
    async def body(broker: Broker, js: JetStreamContext, prefix: str) -> None:
        await js.publish(f'{prefix}.room.created', b'{}')

        [delivery] = await broker.fetch(10, 2)
        await delivery.drop()

        assert await broker.fetch(10, 1) == []

    with_broker(body)


def test_keeps_a_repeated_publish_once() -> None:
    async def body(broker: Broker, js: JetStreamContext, prefix: str) -> None:
        for _ in range(2):
            await js.publish(
                f'{prefix}.room.created', b'{}', headers={'Nats-Msg-Id': 'e1'}
            )

        deliveries = await broker.fetch(10, 2)

        assert len(deliveries) == 1

    with_broker(body)


def test_finds_its_stream_on_the_next_start() -> None:
    async def body(broker: Broker, js: JetStreamContext, prefix: str) -> None:
        await js.publish(f'{prefix}.room.created', b'{}')

        # the same stream and consumer, found again
        await broker.connect()
        [delivery] = await broker.fetch(10, 2)

        assert delivery.attempt == 1

    with_broker(body)


def test_refuses_to_start_without_its_stream() -> None:
    async def main() -> None:
        broker = Broker(config.NATS_URL, Stream(
            name=f'TEST_{uuid4().hex}',
            subject=f'test.{uuid4().hex}.>',
            consumer='scribe',
            ack_wait=5,
        ))

        try:
            with pytest.raises(NotFoundError):
                await broker.connect()
        finally:
            await broker.close()

    asyncio.run(main())
