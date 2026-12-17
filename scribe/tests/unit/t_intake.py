"""
Intake: reading goes on after the broker fails.
"""

# --- IMPORTS ---
from asyncio import Event as Signal
from src.clients.database import Database
from src.services import intake
from src.services.intake import Intake

import asyncio
import pytest


# --- HELPERS ---
class Failing:
    """
    A source that fails a number of times, then stops the intake.
    """

    def __init__(self, failures: int, stop: Signal) -> None:
        """
        Pick how many fetches fail.

        :param failures: How many fetches raise before one succeeds.
        :param stop: Set once a fetch succeeds.

        :return: None.
        """
        self.fetches = 0
        self._failures = failures
        self._stop = stop

    async def fetch(self, batch: int, wait: float) -> list[object]:
        """Fails, then hands nothing over and stops the intake."""
        self.fetches += 1

        if self.fetches <= self._failures:
            raise ConnectionError('broker restarting')

        self._stop.set()

        return []


def intake_with_no_database() -> Intake:
    """An intake that never reaches its database: nothing connects."""
    return Intake(Database('postgresql+asyncpg://unused/unused'), {})


# --- TESTS ---
def test_reads_again_after_the_broker_fails(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(intake, 'PAUSE_SECONDS', 0.01)

    async def main() -> int:
        stop = Signal()
        source = Failing(failures=2, stop=stop)
        await intake_with_no_database().run(source, stop)

        return source.fetches

    assert asyncio.run(main()) == 3


def test_stops_at_once_while_waiting_to_read_again() -> None:

    async def main() -> None:
        stop = Signal()
        source = Failing(failures=1, stop=stop)
        task = asyncio.create_task(intake_with_no_database().run(source, stop))

        # the default pause is seconds long: stopping must not wait for it
        await asyncio.sleep(0.05)
        stop.set()
        await asyncio.wait_for(task, 1)

    asyncio.run(main())
