"""
Event contracts: the schema files match the code that validates events.
"""

# --- IMPORTS ---
from pydantic import ValidationError
from src.handlers import HANDLERS
from src.schemas.envelope import Envelope
from src.utils.schemas import SCHEMAS_DIR
from src.utils.schemas import event_schemas
from src.utils.schemas import render

import pytest


# --- TESTS ---
def test_schema_files_match_the_code() -> None:
    stale = [
        file for file, schema in event_schemas().items()
        if (SCHEMAS_DIR / file).read_text() != render(schema)
    ]

    # run scripts/schemas after changing an event
    assert stale == []


def test_every_handled_event_has_a_schema_file() -> None:
    files = {path.name for path in SCHEMAS_DIR.glob('*.json')}

    assert {f'{name}.v1.json' for name in HANDLERS} <= files


def test_an_envelope_needs_its_id_and_name() -> None:
    with pytest.raises(ValidationError):
        Envelope.model_validate({'version': 1, 'source': 'backend'})
