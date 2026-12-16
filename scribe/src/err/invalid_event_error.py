"""
Invalid event error.
"""

# --- IMPORTS ---
from src.err.scribe_error import ScribeError

import logging


# --- ERROR ---
class InvalidEventError(ScribeError):
    """
    Raised when an event is not json, does not match its schema, or has a
    name nothing handles: no retry fixes it.
    """

    MESSAGE = 'Invalid event!'
    LOG_LEVEL = logging.WARNING
    RETRY = False
