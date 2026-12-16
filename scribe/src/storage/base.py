"""
Base storage.
"""

# --- IMPORTS ---
from collections.abc import Mapping
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.base import Base
from typing import Any


# --- CODE ---
class Storage[Model: Base]:
    """
    The writes every table has, inside the caller's session so one event
    is kept whole or not at all.
    """

    def __init__(self, model: type[Model]) -> None:
        """
        Initialize the storage.

        :param model: The table's model.

        :return: None.
        """
        self.model = model
        self._key = inspect(model).primary_key[0]


    async def add(
        self, session: AsyncSession, values: Mapping[str, Any]
    ) -> bool:
        """
        Adds a row, unless one with the same key is there already.

        :param session: The active database session.
        :param values: Column names and their values.

        :return: True when the row was added.
        """
        statement = (
            insert(self.model)
            .values(dict(values))
            .on_conflict_do_nothing()
            .returning(self._key)
        )

        return (await session.execute(statement)).first() is not None
