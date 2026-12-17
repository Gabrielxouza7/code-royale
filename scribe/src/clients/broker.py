"""
Broker: where the events come from. The only module that knows NATS.
"""

# --- IMPORTS ---
from dataclasses import dataclass
from nats.aio.client import Client
from nats.aio.msg import Msg
from nats.js.api import ConsumerConfig
from typing import Protocol

import nats


# --- CODE ---
class Delivery(Protocol):
    """
    An event handed over by the broker, until it is acked or dropped.
    """

    # the event as published
    data: bytes

    # 1 on the first delivery
    attempt: int

    async def ack(self) -> None:
        """
        Marks the event as kept.

        :return: None.
        """


    async def retry(self, delay: float) -> None:
        """
        Hands the event over again after a while.

        :param delay: How long to wait, in seconds.

        :return: None.
        """


    async def drop(self) -> None:
        """
        Gives up on the event for good.

        :return: None.
        """


@dataclass(frozen=True)
class Stream:
    """
    Where the events are kept, created by the broker's own setup, and who
    reads them.
    """

    name: str
    # every subject it keeps, e.g. 'royale.events.>'
    subject: str
    # the durable consumer: the broker remembers what it acked
    consumer: str
    # how long a delivery may take before it is handed over again
    ack_wait: float


class NatsDelivery:
    """
    A JetStream message, seen as a delivery.
    """

    def __init__(self, message: Msg) -> None:
        """
        Wrap a message.

        :param message: The JetStream message.

        :return: None.
        """
        self._message = message
        self.data = message.data
        self.attempt = message.metadata.num_delivered


    async def ack(self) -> None:
        """
        Marks the event as kept.

        :return: None.
        """
        await self._message.ack()


    async def retry(self, delay: float) -> None:
        """
        Hands the event over again after a while.

        :param delay: How long to wait, in seconds.

        :return: None.
        """
        await self._message.nak(delay=delay)


    async def drop(self) -> None:
        """
        Gives up on the event for good.

        :return: None.
        """
        await self._message.term()


class Broker:
    """
    Reads the events of a JetStream stream through a durable consumer.
    """

    def __init__(self, url: str, stream: Stream) -> None:
        """
        Initialize the broker; nothing connects here.

        :param url: Where NATS is, as 'nats://host:4222'.
        :param stream: The stream and its consumer.

        :return: None.
        """
        self._url = url
        self._stream = stream
        self._client = Client()


    async def connect(self) -> None:
        """
        Connects, and makes sure the consumer exists on the stream.

        :raises NotFoundError: If the stream does not exist: the broker's
            setup creates it, never the scribe.

        :return: None.
        """
        self._client = await nats.connect(
            self._url, max_reconnect_attempts=-1
        )
        jetstream = self._client.jetstream()

        # the scribe decides when to give up: never the broker
        self._subscription = await jetstream.pull_subscribe(
            self._stream.subject,
            durable=self._stream.consumer,
            stream=self._stream.name,
            config=ConsumerConfig(
                ack_wait=self._stream.ack_wait,
                max_deliver=-1,
            ),
        )


    async def fetch(self, batch: int, wait: float) -> list[NatsDelivery]:
        """
        Takes the next events, waiting a while for some to arrive.

        :param batch: The most events to take at once.
        :param wait: How long to wait for one, in seconds.

        :return: The deliveries; none when nothing arrived in time.
        """
        try:
            messages = await self._subscription.fetch(batch, timeout=wait)

        # nothing arrived in time: depending on when the wait ran out, the
        # client raises its own timeout or asyncio's, both a TimeoutError
        except TimeoutError:
            return []

        return [NatsDelivery(message) for message in messages]


    async def close(self) -> None:
        """
        Closes the connection; called once every delivery was answered.

        :return: None.
        """
        await self._client.close()
