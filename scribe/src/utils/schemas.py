"""
Event contracts: the JSON Schema of every event the scribe keeps, written
where the services that publish them can read it.
"""

# --- IMPORTS ---
from pathlib import Path
from src.handlers import HANDLERS
from src.schemas.envelope import Envelope
from typing import Any

import json


# --- GLOBALS ---
# schemas/events at the root of the repository
SCHEMAS_DIR = Path(__file__).resolve().parents[3] / 'schemas' / 'events'


# --- CODE ---
def event_schemas() -> dict[str, dict[str, Any]]:
    """
    The schema of the envelope and of each event's data, by file name.

    :return: The schemas, as '<name>.v1.json' to the schema.
    """
    schemas = {
        f'{name}.v1.json': handler.schema.model_json_schema()
        for name, handler in HANDLERS.items()
    }

    return {'envelope.v1.json': Envelope.model_json_schema(), **schemas}


def render(schema: dict[str, Any]) -> str:
    """
    A schema as it is written to its file.

    :param schema: The schema.

    :return: The file's content.
    """
    return json.dumps(schema, indent=2) + '\n'


def export(directory: Path = SCHEMAS_DIR) -> None:
    """
    Writes every schema to its file.

    :param directory: Where the files go.

    :return: None.
    """
    directory.mkdir(parents=True, exist_ok=True)

    for file, schema in event_schemas().items():
        (directory / file).write_text(render(schema))


if __name__ == '__main__':
    export()
