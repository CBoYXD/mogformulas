from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=None, extra='ignore')

    environment: str = 'local'
    api_port: int = 4100
    # Comma-separated browser origins allowed to open the battle WebSocket. Empty = same origin only.
    allowed_origins: str = ''
    # SQLAlchemy URL; the driver must be psycopg 3 (`postgresql+psycopg://`).
    database_url: str = 'postgresql+psycopg://mogformulas:mogformulas@127.0.0.1:5432/mogformulas'
    # Session cookie lifetime in days.
    session_ttl_days: int = 30
    # Mark the session cookie Secure (set true behind HTTPS).
    cookie_secure: bool = False

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip('/') for o in self.allowed_origins.split(',') if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


class TutorSettings(BaseSettings):
    """Server-hosted AI tutor settings (`MOG_TUTOR_*`)."""

    model_config = SettingsConfigDict(env_prefix='MOG_TUTOR_', env_file=None, extra='ignore')

    # Optional private BYOK HTTPS origin.
    personal_origin: str = ''
    # Optional built-in server AI provider ('openai' | 'claude' | 'gemini').
    provider: str = ''
    api_key: str = ''
    model: str = ''
    # Daily per-user message limit when using the built-in server AI key.
    daily_limit: int = 25
