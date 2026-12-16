"""
FastAPI application instance.
"""

# --- IMPORTS ---
from fastapi import FastAPI
from importlib.metadata import version


# --- GLOBALS ---
DESCRIPTION = 'Keeps what the Code Royale services publish: metrics today.'
APP_VERSION = version('code-royale-scribe')


# --- CODE ---
app = FastAPI(
    title='Scribe',
    description=DESCRIPTION,
    version=APP_VERSION,
)
