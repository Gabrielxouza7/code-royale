"""
HTTP routers.
"""

# --- IMPORTS ---
from fastapi import FastAPI
from src.routers import system


# --- CODE ---
def mount(app: FastAPI) -> None:
    """
    Mounts all routers on the application.

    :param app: The FastAPI application instance.

    :return: None.
    """
    app.include_router(system.router, tags=['system'], prefix='/system')
