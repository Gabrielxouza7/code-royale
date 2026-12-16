"""
Data integrity error.
"""

# --- IMPORTS ---
from src.err.scribe_error import ScribeError

import logging


# --- ERROR ---
class DataIntegrityError(ScribeError):
    """
    Raised when a write breaks a rule of the database, or carries a value
    its column cannot hold: trying again replays the same rejection.
    """

    MESSAGE = 'Conflicting data!'
    LOG_LEVEL = logging.WARNING
    RETRY = False
