"""
Startup and shutdown event handlers.
"""

# --- IMPORTS ---
from fastapi import FastAPI
from src.system import Health
from src.system import Info

import logging


# --- GLOBALS ---
logger = logging.getLogger(__name__)


# --- CODE ---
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
        extra={},
    )

    app.state.health.status = 'OK'

    logger.info('started')


async def on_shutdown(app: FastAPI) -> None:
    """
    Run on service shutdown.

    :param app: The FastAPI application instance.

    :return: None.
    """
    logger.info('stopped')
