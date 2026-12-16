"""
Errors as text: what the logs and dead events show.
"""

# --- IMPORTS ---
from src.err.invalid_event_error import InvalidEventError


# --- CODE ---
def test_reads_as_message_then_details() -> None:
    """
    The message comes first, then each detail.
    """
    assert str(InvalidEventError("'made.up'")) == "Invalid event!: 'made.up'"


def test_reads_as_message_alone() -> None:
    """
    Without details, only the message.
    """
    assert str(InvalidEventError()) == 'Invalid event!'


def test_has_a_slug() -> None:
    """
    The slug is the class name in snake_case.
    """
    assert InvalidEventError.slug() == 'invalid_event_error'
