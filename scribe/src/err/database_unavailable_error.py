"""
Database unavailable error.
"""

# --- IMPORTS ---
from src.err.scribe_error import ScribeError

import logging


# --- ERROR ---
class DatabaseUnavailableError(ScribeError):
    """
    Raised when the database cannot be reached, or fails for any reason
    other than the data it was given.
    """

    MESSAGE = 'Database temporarily unavailable!'
    LOG_LEVEL = logging.ERROR
    RETRY = True
