"""
Application configuration.
"""

# --- IMPORTS ---
from pydantic import SecretStr
from pydantic_settings import BaseSettings
from pydantic_settings import SettingsConfigDict


# --- CONFIG ---
class Config(BaseSettings):
    """
    Reads configuration from environment variables and .env file.
    """

    # general
    LOG_LEVEL: str = 'INFO'

    # set by the image build; logged on every line
    VERSION: str = 'dev'
    COMMIT: str = 'unknown'

    # where the events come from
    NATS_URL: str

    # where they are kept: this service's own database
    DATABASE_URL: SecretStr

    # pydantic settings
    model_config = SettingsConfigDict(env_file='.env', extra='ignore')


# shared singleton: import `config` instead of instantiating Config again
config = Config()
