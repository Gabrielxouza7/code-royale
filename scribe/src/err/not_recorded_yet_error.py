"""
Not recorded yet error.
"""

# --- IMPORTS ---
from src.err.scribe_error import ScribeError

import logging


# --- ERROR ---
class NotRecordedYetError(ScribeError):
    """
    Raised when an event ends something whose own event was not recorded
    yet, e.g. a player who leaves before their joining is stored.
    """

    MESSAGE = 'Not recorded yet, retried later!'
    LOG_LEVEL = logging.WARNING
    RETRY = True
