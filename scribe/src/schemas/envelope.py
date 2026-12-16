"""
Event envelope: what wraps every event, whoever publishes it.
"""

# --- IMPORTS ---
from datetime import datetime
from pydantic import BaseModel
from typing import Any
from uuid import UUID


# --- CODE ---
class Envelope(BaseModel):
    """
    An event as published: the publisher only chooses the name and data.
    """

    # unique per event: a repeated publish or delivery is kept once
    id: UUID
    name: str
    version: int
    # which service published it: backend, lsp...
    source: str
    occurred_at: datetime
    data: dict[str, Any]
