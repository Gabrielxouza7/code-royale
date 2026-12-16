"""
Settings every test runs with: the dev compose's services, the test
database. Set before anything reads the config.
"""

# --- IMPORTS ---
import os


# --- GLOBALS ---
os.environ.setdefault('NATS_URL', 'nats://localhost:4222')
os.environ['DATABASE_URL'] = os.environ.get(
    'TEST_DATABASE_URL',
    'postgresql+asyncpg://scribe:goodpassword@localhost:5432/scribe_test',
)

# every test logs as the service does, so a bad log line fails it
from src.utils.logging_config import setup_logger  # noqa: E402


setup_logger()
