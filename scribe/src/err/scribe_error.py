"""
Base scribe error.
"""

# --- IMPORTS ---
from typing import Any

import logging
import re


# --- ERROR CLASS ---
class ScribeError(Exception):
    """
    Base scribe error.
    """

    MESSAGE = 'Generic scribe error'
    LOG_LEVEL = logging.ERROR

    # whether the same event may succeed if tried again later
    RETRY = False

    def __init__(self, *args: Any) -> None:
        """
        Initialize a scribe error.

        :param *args: Optional additional context or details for the error.

        :return: None.
        """
        super().__init__(self.MESSAGE, *args)


    def __str__(self) -> str:
        """
        The message, then the details, e.g. "Invalid event!: 'made.up'".

        :return: The error as text.
        """
        return ': '.join(str(arg) for arg in self.args)


    @classmethod
    def slug(cls) -> str:
        """
        Stable snake_case error slug derived from the class name.

        :return: The error slug.
        """
        return re.sub(r'(?<!^)(?=[A-Z])', '_', cls.__name__).lower()
