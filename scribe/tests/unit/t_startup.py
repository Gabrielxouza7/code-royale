"""
Startup: the process ends when the intake stops before shutdown.
"""

# --- IMPORTS ---
from asyncio import Event as Signal
from fastapi import FastAPI
from src import startup
from src.system import Health
from typing import Any

import asyncio
import pytest
import signal


# --- HELPERS ---
def finished(stopping: bool, monkeypatch: pytest.MonkeyPatch) -> tuple[
    FastAPI, list[int]
]:
    """
    Lets an intake die, and records the signals the process sends itself.

    :param stopping: Whether the service was shutting down.
    :param monkeypatch: Replaces the kill, so the tests live on.

    :return: The app, and the signals sent.
    """
    sent: list[int] = []
    monkeypatch.setattr(
        startup.os, 'kill', lambda pid, sig: sent.append(sig)
    )

    async def dies() -> None:
        raise RuntimeError('intake bug')

    async def main() -> FastAPI:
        app = FastAPI()
        app.state.health = Health(status='OK')
        app.state.stop = Signal()

        if stopping:
            app.state.stop.set()

        task: asyncio.Task[Any] = asyncio.create_task(dies())
        await asyncio.wait([task])
        startup.on_intake_done(app, task)

        return app

    return asyncio.run(main()), sent


# --- TESTS ---
def test_ends_the_process_when_the_intake_dies(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    app, sent = finished(stopping=False, monkeypatch=monkeypatch)

    assert (app.state.health.status, sent) == ('FAILURE', [signal.SIGTERM])


def test_lets_the_intake_end_at_shutdown(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    app, sent = finished(stopping=True, monkeypatch=monkeypatch)

    assert (app.state.health.status, sent) == ('OK', [])
