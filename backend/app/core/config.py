"""Application configuration and environment settings."""

from __future__ import annotations

import sys
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

_IS_FROZEN = bool(getattr(sys, "frozen", False))
_ENV_FILES: tuple[Path | str, ...] = (
    () if _IS_FROZEN else (Path(__file__).resolve().parents[3] / ".env", ".env")
)


class Settings(BaseSettings):
    """Environment-backed configuration for the local VaaniFlow backend."""

    model_config = SettingsConfigDict(
        env_prefix="VAANIFLOW_",
        env_file=_ENV_FILES,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    env: str = Field(default="production" if _IS_FROZEN else "development")
    host: str = Field(default="127.0.0.1")
    port: int = Field(default=8765, ge=1, le=65535)
    log_level: str = Field(default="INFO")
    live_typing_enabled: bool = Field(default=False)
    session_token: str | None = Field(default=None)
    data_dir: Path | None = Field(default=None)
    bundled_models_dir: Path | None = Field(default=None)
    cors_origins: str = Field(
        default=(
            "http://localhost:1420,http://127.0.0.1:1420,"
            "http://localhost:5173,http://127.0.0.1:5173,"
            "tauri://localhost,http://tauri.localhost"
        )
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_config() -> Settings:
    """Return cached configuration instance."""
    return Settings()
