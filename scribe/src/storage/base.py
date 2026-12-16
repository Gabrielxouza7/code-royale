"""
Base storage.
"""

# --- IMPORTS ---
from collections.abc import Mapping
from collections.abc import Sequence
from sqlalchemy import ColumnElement
from sqlalchemy import CursorResult
from sqlalchemy import func
from sqlalchemy import inspect
from sqlalchemy import update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from src.err.not_recorded_yet_error import NotRecordedYetError
from src.models.base import Base
from typing import Any
from typing import cast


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


    async def add_many(
        self, session: AsyncSession, rows: Sequence[Mapping[str, Any]]
    ) -> None:
        """
        Adds several rows, skipping those already there.

        :param session: The active database session.
        :param rows: The rows, as column names and values.

        :return: None.
        """
        # nothing to add
        if not rows:
            return

        statement = (
            insert(self.model)
            .values([dict(row) for row in rows])
            .on_conflict_do_nothing()
        )

        await session.execute(statement)


    async def upsert(
        self,
        session: AsyncSession,
        values: Mapping[str, Any],
        changes: Sequence[str],
    ) -> None:
        """
        Adds a row, or changes some columns of the one already there.

        :param session: The active database session.
        :param values: Column names and their values.
        :param changes: The columns to change when the row exists.

        :return: None.
        """
        statement = insert(self.model).values(dict(values))
        statement = statement.on_conflict_do_update(
            index_elements=[self._key],
            set_={column: statement.excluded[column] for column in changes},
        )

        await session.execute(statement)


    async def fill(
        self, session: AsyncSession, key: Any, values: Mapping[str, Any]
    ) -> None:
        """
        Fills columns of a row that must exist; a column already filled
        keeps its value, so the first fact wins.

        :param session: The active database session.
        :param key: The row's primary key.
        :param values: Column names and their values.

        :raises NotRecordedYetError: If the row is not stored yet.

        :return: None.
        """
        filled = await self.fill_where(session, values, self._key == key)

        # its own event did not land yet: try again later
        if not filled:
            raise NotRecordedYetError(f'{self.model.__tablename__} {key}')


    async def fill_where(
        self,
        session: AsyncSession,
        values: Mapping[str, Any],
        *conditions: ColumnElement[bool],
    ) -> int:
        """
        Fills columns of the rows that match; filled columns keep their
        value.

        :param session: The active database session.
        :param values: Column names and their values.
        :param conditions: What the rows must match.

        :return: How many rows matched.
        """
        columns = inspect(self.model).columns

        statement = (
            update(self.model)
            .where(*conditions)
            .values({
                name: func.coalesce(columns[name], value)
                for name, value in values.items()
            })
        )

        result = await session.execute(statement)

        return cast(CursorResult[Any], result).rowcount


    async def set_where(
        self,
        session: AsyncSession,
        values: Mapping[str, Any],
        *conditions: ColumnElement[bool],
    ) -> int:
        """
        Sets columns of the rows that match, over what they held.

        :param session: The active database session.
        :param values: Column names and their values.
        :param conditions: What the rows must match.

        :return: How many rows matched.
        """
        statement = (
            update(self.model).where(*conditions).values(dict(values))
        )

        result = await session.execute(statement)

        return cast(CursorResult[Any], result).rowcount
