"""
Language server events written to their table.
"""

# --- IMPORTS ---
from sqlalchemy.ext.asyncio import AsyncSession
from src.models.lsp_session import LspSession
from src.schemas.lsp import LspSessionEnded
from src.storage.base import Storage


# --- GLOBALS ---
lsp_sessions = Storage(LspSession)


# --- CODE ---
async def lsp_session_ended(
    session: AsyncSession, data: LspSessionEnded
) -> None:
    """
    Stores a connection to the lsp service.

    :param session: The event's session.
    :param data: The event's data.

    :return: None.
    """
    row = data.model_dump()
    row['id'] = row.pop('session_id')

    await lsp_sessions.add(session, row)
