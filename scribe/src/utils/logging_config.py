"""
Logging configuration: one JSON line per event, like the other services.
"""

# --- IMPORTS ---
from datetime import UTC
from datetime import datetime
from src.config import config
from typing import Any

import json
import logging


# --- GLOBALS ---
# attributes every log record has: what is left came in `extra`
STANDARD_FIELDS = set(vars(logging.makeLogRecord({}))) | {'message'}


# --- CODE ---
class JsonFormatter(logging.Formatter):
    """
    Formats a record as one JSON line: the message is the event's name.
    """

    def format(self, record: logging.LogRecord) -> str:
        """
        Turns a record into a JSON line.

        :param record: The log record.

        :return: The JSON line.
        """
        line: dict[str, Any] = {
            'level': record.levelname,
            'time': datetime.fromtimestamp(record.created, UTC).isoformat(),
            'service': 'scribe',
            'version': config.VERSION,
            'commit': config.COMMIT,
            'event': record.getMessage(),
        }

        # the fields passed in `extra`
        line.update({
            key: value for key, value in vars(record).items()
            if key not in STANDARD_FIELDS
        })

        # a bug: the stack goes along
        if record.exc_info:
            line['stack'] = self.formatException(record.exc_info)

        return json.dumps(line, default=str)


def setup_logger() -> logging.Logger:
    """
    Set up the root logger.

    :return: Configured root logger.
    """
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())

    root_logger = logging.getLogger()
    root_logger.setLevel(config.LOG_LEVEL.upper())
    root_logger.handlers = [handler]

    # silence noisy external libraries
    logging.getLogger('nats').setLevel(logging.WARNING)
    logging.getLogger('asyncio').setLevel(logging.WARNING)

    return root_logger
