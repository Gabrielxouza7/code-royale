"""
Every event the scribe keeps, by name: its schema and how it is written.
"""

# --- IMPORTS ---
from src.handlers.game import examples_ran
from src.handlers.game import player_joined
from src.handlers.game import player_left
from src.handlers.game import room_closed
from src.handlers.game import room_created
from src.handlers.game import round_finished
from src.handlers.game import round_started
from src.handlers.handler import Handler
from src.handlers.lsp import lsp_session_ended
from src.schemas.game import ExamplesRan
from src.schemas.game import PlayerJoined
from src.schemas.game import PlayerLeft
from src.schemas.game import RoomClosed
from src.schemas.game import RoomCreated
from src.schemas.game import RoundFinished
from src.schemas.game import RoundStarted
from src.schemas.lsp import LspSessionEnded


# --- GLOBALS ---
HANDLERS: dict[str, Handler] = {
    'room.created': Handler(RoomCreated, room_created),
    'player.joined': Handler(PlayerJoined, player_joined),
    'player.left': Handler(PlayerLeft, player_left),
    'room.closed': Handler(RoomClosed, room_closed),
    'round.started': Handler(RoundStarted, round_started),
    'round.finished': Handler(RoundFinished, round_finished),
    'examples.ran': Handler(ExamplesRan, examples_ran),
    'lsp.session.ended': Handler(LspSessionEnded, lsp_session_ended),
}
