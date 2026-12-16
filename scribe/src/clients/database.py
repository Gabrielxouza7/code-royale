"""
Database connection.
"""

# --- IMPORTS ---
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.ext.asyncio import async_sessionmaker
from sqlalchemy.ext.asyncio import create_async_engine
from src.err.data_integrity_error import DataIntegrityError
from src.err.database_unavailable_error import DatabaseUnavailableError
from src.err.scribe_error import ScribeError


# --- GLOBALS ---
CONNECT_TIMEOUT = 5

# sqlstate class of a value the column cannot hold
INVALID_VALUE_STATE = '22'


# --- CODE ---
class Database:
    """
    Holds the connections to the database and hands out sessions.
    """

    def __init__(self, url: str) -> None:
        """
        Initialize the database connection.

        Nothing connects here: the first connection opens on the first query.

        :param url: Where the database is, as 'postgresql+asyncpg://...'.

        :return: None.
        """
        self._engine = create_async_engine(
            url,
            pool_pre_ping=True,
            connect_args={'timeout': CONNECT_TIMEOUT},
            hide_parameters=True,
        )
        self._sessions = async_sessionmaker(
            self._engine,
            expire_on_commit=False,
        )


    @staticmethod
    def _sqlstate(error: Exception) -> str:
        """
        The code postgres answered with, if it answered.

        :param error: What a database operation raised.

        :return: The sqlstate, or an empty string.
        """
        original = getattr(error, 'orig', None)

        return str(getattr(original, 'sqlstate', None) or '')


    def _translate(self, error: Exception) -> ScribeError:
        """
        Turns a database failure into the error that says what to do next.

        :param error: What a database operation raised.

        :return: Data integrity or unavailable.
        """
        # the driver's own message: the full one carries the statement
        details = str(getattr(error, 'orig', None) or error)
        state = self._sqlstate(error)

        # the database answered and rejected the data
        if isinstance(error, IntegrityError) or state.startswith(
            INVALID_VALUE_STATE
        ):
            return DataIntegrityError(details)

        # it could not be reached, or failed the operation
        return DatabaseUnavailableError(details)


    @asynccontextmanager
    async def session(self) -> AsyncGenerator[AsyncSession]:
        """
        Opens a session for one unit of work.

        The block is committed when it ends and rolled back when it raises.

        :raises DataIntegrityError: If the write breaks a database rule or
            carries a value the column cannot hold.
        :raises DatabaseUnavailableError: If the database cannot be reached
            or rejects the operation for any other reason.

        :return: The session, as an async context manager.
        """
        session = self._sessions()

        try:
            yield session
            await session.commit()

        # error already says what to do: roll back and re-raise
        except ScribeError:
            await session.rollback()
            raise

        # the operation failed at the database
        except (SQLAlchemyError, OSError) as error:
            await session.rollback()

            raise self._translate(error) from error

        # any other error: roll back and re-raise
        except Exception:
            await session.rollback()
            raise

        # no matter what: close the session
        finally:
            await session.close()


    async def check(self) -> None:
        """
        Checks the database answers.

        :raises DatabaseUnavailableError: If it cannot be reached.

        :return: None.
        """
        async with self.session() as session:
            await session.execute(text('select 1'))


    async def close(self) -> None:
        """
        Closes every connection.

        :return: None.
        """
        await self._engine.dispose()
