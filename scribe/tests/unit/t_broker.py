"""
Broker: a fetch that times out, whichever timeout the client raises.
"""

# --- IMPORTS ---
from src.clients.broker import Broker
from src.clients.broker import Stream

import asyncio
import nats.errors
import pytest


# --- HELPERS ---
class TimingOut:
    """
    A pull subscription whose wait always runs out.
    """

    def __init__(self, error: Exception) -> None:
        """
        Pick the timeout to raise.

        :param error: What fetch raises.

        :return: None.
        """
        self._error = error

    async def fetch(self, batch: int, timeout: float) -> list[object]:
        """Raises the timeout."""
        raise self._error


# --- TESTS ---
@pytest.mark.parametrize('error', [
    nats.errors.TimeoutError(),

    # asyncio's, raised when the wait runs out between the client's two
    # requests
    TimeoutError(),
])
def test_takes_a_timeout_as_nothing_arrived(error: Exception) -> None:
    broker = Broker('nats://unused:4222', Stream(
        name='EVENTS', subject='events.>', consumer='scribe', ack_wait=5,
    ))
    broker._subscription = TimingOut(error)  # type: ignore[assignment]

    assert asyncio.run(broker.fetch(10, 1)) == []
