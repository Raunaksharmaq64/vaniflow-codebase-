"""Pydantic v2 schemas for VaaniFlow API contracts."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ThemeMode = Literal["dark", "light", "system"]
PreferredLanguage = Literal["en", "hi", "hi-en"]
TranscriptionMode = Literal["local", "cloud", "auto"]
ProviderCategory = Literal["stt", "refinement"]
ProviderState = Literal["ready", "unavailable", "not_implemented"]


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: Any = None


class ErrorResponse(BaseModel):
    error: ErrorDetail


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: str = "vaaniflow-backend"
    version: str
    phase: str = "phase-1"


class DatabaseStatus(BaseModel):
    connected: bool
    engine: str = "sqlite"
    applied_migrations: list[str]
    schema_version: str | None


class SystemStatusResponse(BaseModel):
    service: str = "vaaniflow-backend"
    backend_version: str
    phase: str = "phase-1"
    operating_system: str
    os_release: str
    python_version: str
    environment: str
    host: str
    port: int
    database: DatabaseStatus
    privacy_mode: bool
    providers_total: int
    providers_ready: int
    recording_available: bool = False
    transcription_available: bool = False
    text_injection_available: bool = False


class AppSettingsResponse(BaseModel):
    theme: ThemeMode = "dark"
    language: PreferredLanguage = "hi-en"
    transcription_mode: TranscriptionMode = "local"
    shortcut_hotkey: str = "Ctrl+Shift+Space"
    privacy_mode: bool = True
    auto_insert_enabled: bool = False
    retain_history: bool = False
    audio_retention: bool = False
    updated_at: str | None = None


class AppSettingsPatch(BaseModel):
    """Partial settings update payload with strict validation."""

    model_config = ConfigDict(extra="forbid")

    theme: ThemeMode | None = None
    language: PreferredLanguage | None = None
    transcription_mode: TranscriptionMode | None = None
    shortcut_hotkey: str | None = Field(default=None, min_length=3, max_length=64)
    privacy_mode: bool | None = None
    auto_insert_enabled: bool | None = None
    retain_history: bool | None = None
    audio_retention: bool | None = None

    @field_validator("shortcut_hotkey")
    @classmethod
    def validate_shortcut_hotkey(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("shortcut_hotkey must contain at least 3 non-whitespace characters.")
        return cleaned


class ProviderStatusItem(BaseModel):
    id: str
    display_name: str
    category: ProviderCategory
    is_local: bool
    supported_languages: list[str]
    capabilities: list[str]
    configured: bool
    status: ProviderState
    reason: str
    timeout_seconds: float
    supports_cancellation: bool


class ProvidersStatusResponse(BaseModel):
    privacy_mode: bool
    external_calls_enabled: bool = False
    providers: list[ProviderStatusItem]
