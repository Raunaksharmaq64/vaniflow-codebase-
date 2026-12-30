"""Application services for settings, system health, and provider status."""

from __future__ import annotations

import platform
from typing import Any

from app import __version__
from app.core.config import Settings
from app.database.connection import Database
from app.providers.base import BaseProvider
from app.repositories.settings_repo import SettingsRepository
from app.schemas.api import (
    AppSettingsPatch,
    AppSettingsResponse,
    DatabaseStatus,
    ProvidersStatusResponse,
    ProviderStatusItem,
    SystemStatusResponse,
)

DEFAULT_SETTINGS: dict[str, Any] = {
    "theme": "dark",
    "language": "hi-en",
    "transcription_mode": "local",
    "shortcut_hotkey": "Ctrl+Shift+Space",
    "privacy_mode": True,
    "auto_insert_enabled": False,
    "retain_history": False,
    "audio_retention": False,
}


class SettingsService:
    def __init__(self, repo: SettingsRepository) -> None:
        self._repo = repo

    def get_settings(self) -> AppSettingsResponse:
        stored, updated_at = self._repo.get_all()
        merged = {**DEFAULT_SETTINGS, **stored}
        return AppSettingsResponse(**merged, updated_at=updated_at)

    def update_settings(self, patch: AppSettingsPatch) -> AppSettingsResponse:
        updates = patch.model_dump(exclude_none=True)
        if not updates:
            return self.get_settings()

        # Privacy Mode guard: disallow switching directly to cloud mode while privacy_mode is active
        current = self.get_settings()
        effective_privacy = updates.get("privacy_mode", current.privacy_mode)
        effective_mode = updates.get("transcription_mode", current.transcription_mode)
        if effective_privacy and effective_mode == "cloud":
            raise ValueError(
                "Cloud transcription mode cannot be enabled while Privacy Mode is active."
            )

        self._repo.upsert_many(updates)
        return self.get_settings()


class SystemService:
    def __init__(
        self,
        config: Settings,
        db: Database,
        settings_service: SettingsService,
        providers: list[BaseProvider],
        *,
        stt_engine: Any | None = None,
        model_manager: Any | None = None,
    ) -> None:
        self._config = config
        self._db = db
        self._settings_service = settings_service
        self._providers = providers
        self._stt_engine = stt_engine
        self._model_manager = model_manager

    def get_status(self) -> SystemStatusResponse:
        connected = self._db.ping()
        migrations = self._db.get_applied_migrations() if connected else []
        app_settings = self._settings_service.get_settings()
        statuses = [provider.get_status() for provider in self._providers]
        ready_count = sum(1 for s in statuses if s.status == "ready")

        local_runtime_ok = bool(self._stt_engine and self._stt_engine.is_runtime_available())
        installed_models = (
            self._model_manager.list_installed(self._stt_engine.active_model_id)
            if self._model_manager and self._stt_engine
            else []
        )
        local_stt_ready = local_runtime_ok and len(installed_models) > 0
        if local_stt_ready:
            ready_count = max(ready_count, 1)

        return SystemStatusResponse(
            backend_version=__version__,
            operating_system=platform.system(),
            os_release=f"{platform.release()} ({platform.version()})",
            python_version=platform.python_version(),
            environment=self._config.env,
            host=self._config.host,
            port=self._config.port,
            database=DatabaseStatus(
                connected=connected,
                applied_migrations=migrations,
                schema_version=migrations[-1] if migrations else None,
            ),
            privacy_mode=app_settings.privacy_mode,
            providers_total=len(self._providers),
            providers_ready=ready_count,
            recording_available=True,
            transcription_available=local_stt_ready,
            text_injection_available=False,
        )

    def get_providers_status(self) -> ProvidersStatusResponse:
        app_settings = self._settings_service.get_settings()
        local_runtime_ok = bool(self._stt_engine and self._stt_engine.is_runtime_available())
        installed_models = (
            self._model_manager.list_installed(self._stt_engine.active_model_id)
            if self._model_manager and self._stt_engine
            else []
        )
        items: list[ProviderStatusItem] = []
        for provider in self._providers:
            health = provider.get_status()
            desc = provider.descriptor
            status = health.status
            configured = health.configured
            reason = health.reason
            if desc.id == "faster_whisper":
                if local_runtime_ok and installed_models:
                    status = "ready"
                    configured = True
                    model_names = ", ".join(m["id"] for m in installed_models)
                    reason = f"Local CPU INT8 ready (installed: {model_names})."
                elif local_runtime_ok:
                    status = "unavailable"
                    configured = False
                    reason = "Runtime installed. Download Tiny or Base model in Settings."
                else:
                    status = "unavailable"
                    configured = False
                    reason = "Install faster-whisper and numpy to enable offline STT."
            items.append(
                ProviderStatusItem(
                    id=desc.id,
                    display_name=desc.display_name,
                    category=desc.category,
                    is_local=desc.is_local,
                    supported_languages=list(desc.supported_languages),
                    capabilities=list(desc.capabilities),
                    configured=configured,
                    status=status,
                    reason=reason,
                    timeout_seconds=provider.config.timeout_seconds,
                    supports_cancellation=provider.config.supports_cancellation,
                )
            )
        return ProvidersStatusResponse(
            privacy_mode=app_settings.privacy_mode,
            external_calls_enabled=False,
            providers=items,
        )
