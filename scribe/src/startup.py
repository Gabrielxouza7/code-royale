"""
Startup and shutdown event handlers.
"""

# --- IMPORTS ---
from fastapi import FastAPI
from functools import partial
from src.clients.broker import Broker
from src.clients.broker import Stream
from src.clients.database import Database
from src.config import config
from src.handlers import HANDLERS
from src.services.intake import Intake
from src.system import Health
from src.system import Info

import asyncio
import logging
import os
import signal


# --- GLOBALS ---
logger = logging.getLogger(__name__)

# what every service publishes; its limits live with the broker, in the
# deploy's configs/nats/streams
EVENTS = Stream(
    name='ROYALE_EVENTS',
    subject='royale.events.>',
    consumer='scribe',
    ack_wait=60,
)


# --- CODE ---
def on_intake_done(app: FastAPI, task: asyncio.Task[None]) -> None:
    """
    Ends the process when the intake stops before shutdown: the container
    restarts, instead of staying up and healthy while keeping nothing.

    :param app: The FastAPI application instance.
    :param task: The intake, done.

    :return: None.
    """
    # stopped on purpose, at shutdown
    if app.state.stop.is_set():
        return

    error = None if task.cancelled() else task.exception()
    logger.critical('intake_stopped', exc_info=error)

    app.state.health.status = 'FAILURE'
    os.kill(os.getpid(), signal.SIGTERM)


async def on_startup(app: FastAPI) -> None:
    """
    Initialize the service on startup.

    :param app: The FastAPI application instance.

    :return: None.
    """
    # initialize health and info
    app.state.health = Health()
    app.state.info = Info(
        name=app.title,
        description=app.description,
        version=app.version,
        extra={'stream': EVENTS.name, 'consumer': EVENTS.consumer},
    )

    # set up the database connection (it opens on the first query)
    app.state.database = Database(config.DATABASE_URL.get_secret_value())

    # reach the broker, and make sure the consumer exists on the stream
    app.state.broker = Broker(config.NATS_URL, EVENTS)
    await app.state.broker.connect()

    # keep the events in the background, until shutdown
    app.state.stop = asyncio.Event()
    app.state.intake = asyncio.create_task(
        Intake(app.state.database, HANDLERS).run(
            app.state.broker, app.state.stop
        )
    )
    app.state.intake.add_done_callback(partial(on_intake_done, app))

    app.state.health.status = 'OK'

    logger.info('started', extra={'stream': EVENTS.name})


async def on_shutdown(app: FastAPI) -> None:
    """
    Run on service shutdown.

    :param app: The FastAPI application instance.

    :return: None.
    """
    # let the current batch finish, then close everything
    app.state.stop.set()

    # an intake that died early raised already: its error was logged then
    await asyncio.wait([app.state.intake])
    await app.state.broker.close()
    await app.state.database.close()

    logger.info('stopped')
