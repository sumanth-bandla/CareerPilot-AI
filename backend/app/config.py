"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(BACKEND_DIR / ".env", BACKEND_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "CareerPilot AI"
    environment: str = "development"
    api_prefix: str = "/api"
    secret_key: str = "dev-only-change-me"

    # Database
    database_url: str = ""
    auto_create_tables: bool = True
    seed_demo_data: bool = True

    # Supabase (server)
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""
    # Demo auth is for local evaluation only. It is force-disabled in production.
    allow_demo_auth: bool = True
    dev_jwt_secret: str = "careerpilot-demo-secret-change-me"
    dev_token_minutes: int = 60 * 24 * 7

    # Gemini
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Web security
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    max_upload_mb: int = 8
    rate_limit_per_minute: int = 120

    # Storage
    storage_dir: Path = BACKEND_DIR / "storage"

    @field_validator("cors_origins")
    @classmethod
    def strip_origins(cls, value: str) -> str:
        return value.strip()

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [item.strip() for item in self.cors_origins.split(",")]
        return [origin for origin in origins if origin]

    @property
    def is_production(self) -> bool:
        env = self.environment.lower()
        if env in {"production", "prod"}:
            return True
        # Vercel production deployments must be treated as production even if a
        # custom ENVIRONMENT var was left at a non-production value.
        return os.environ.get("VERCEL_ENV") == "production"

    @property
    def demo_auth_enabled(self) -> bool:
        # Hard safety: never allow demo auth in production deployments.
        if self.is_production:
            return False
        return bool(self.allow_demo_auth)

    @property
    def supabase_configured(self) -> bool:
        # Backend can verify Supabase JWTs via JWKS when SUPABASE_URL is set,
        # or via a shared JWT secret when SUPABASE_JWT_SECRET is set.
        return bool(self.supabase_url or self.supabase_jwt_secret)

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def supabase_storage_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)

    @property
    def effective_database_url(self) -> str:
        url = self.database_url.strip()
        if not url:
            # Vercel serverless filesystem is read-only except /tmp.
            if os.environ.get("VERCEL"):
                return "sqlite:////tmp/careerpilot.db"
            return f"sqlite:///{BACKEND_DIR / 'careerpilot.db'}"
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg://", 1)
        elif url.startswith("postgresql://"):
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @property
    def is_sqlite(self) -> bool:
        return self.effective_database_url.startswith("sqlite")

    @property
    def jwks_url(self) -> str:
        base = self.supabase_url.rstrip("/")
        return f"{base}/auth/v1/.well-known/jwks.json" if base else ""

    @property
    def effective_storage_dir(self) -> Path:
        if self.supabase_storage_configured:
            return self.storage_dir
        if os.environ.get("VERCEL"):
            return Path("/tmp/storage")
        return self.storage_dir


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
