"""
Handler: what an event's data looks like, and how it is written.
"""

# --- IMPORTS ---
from collections.abc import Awaitable
from collections.abc import Callable
from dataclasses import dataclass
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Any


# --- CODE ---
@dataclass(frozen=True)
class Handler:
    """
    Validates an event's data and writes it, inside the event's session.
    """

    schema: type[BaseModel]
    write: Callable[[AsyncSession, Any], Awaitable[None]]
