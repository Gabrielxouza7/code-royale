"""
Service entry point.
"""

# --- IMPORTS ---
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from fastapi import FastAPI
from src import routers
from src.app import app
from src.startup import on_shutdown
from src.startup import on_startup
from src.utils.logging_config import setup_logger


# --- GLOBALS ---
setup_logger()
routers.mount(app)


# --- CODE ---
@asynccontextmanager
async def lifespan(application: FastAPI) -> AsyncGenerator[None]:
    """
    Handles startup and shutdown events for the application.

    :param application: The FastAPI application instance.

    :return: Async generator for the lifespan context.
    """
    await on_startup(application)

    try:
        yield

    finally:
        await on_shutdown(application)


app.router.lifespan_context = lifespan
