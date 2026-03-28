from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Supabase
    SUPABASE_URL: str
    SUPABASE_ANON_KEY: str
    SUPABASE_SERVICE_ROLE_KEY: str

    # AI
    AI_PROVIDER: str = "claude"
    ANTHROPIC_API_KEY: str = ""
    OPENAI_API_KEY: str = ""

    # Redis / Celery
    REDIS_URL: str = "redis://localhost:6379/0"

    # CORS
    CORS_ORIGINS: list[str] = ["http://localhost:3000"]

    # Job API keys (optional — scrapers skip if not set)
    RAPIDAPI_KEY: str = ""      # JSearch via RapidAPI
    ADZUNA_APP_ID: str = ""     # Adzuna API
    ADZUNA_APP_KEY: str = ""    # Adzuna API

    # App
    BACKEND_URL: str = "http://localhost:8000"
    DEBUG: bool = False

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
