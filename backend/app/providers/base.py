"""Extensible abstract provider contracts for future STT and AI refinement engines."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Literal

ProviderCategory = Literal["stt", "refinement"]
ProviderState = Literal["ready", "unavailable", "not_implemented"]


@dataclass(frozen=True)
class ProviderDescriptor:
    id: str
    display_name: str
    category: ProviderCategory
    is_local: bool
    supported_languages: tuple[str, ...]
    capabilities: tuple[str, ...]


@dataclass(frozen=True)
class ProviderConfig:
    enabled: bool = False
    timeout_seconds: float = 30.0
    supports_cancellation: bool = True


@dataclass(frozen=True)
class ProviderHealth:
    status: ProviderState
    configured: bool
    reason: str


@dataclass(frozen=True)
class ProcessingMetadata:
    provider_id: str
    language: str | None = None
    elapsed_ms: float | None = None
    privacy_mode_enforced: bool = True
    extra: dict[str, str | int | float | bool] = field(default_factory=dict)


@dataclass(frozen=True)
class FailoverPolicy:
    """Future failover routing contract; Privacy Mode strictly blocks cloud failover."""

    privacy_mode: bool = True
    allow_cloud_failover: bool = False

    def permits_provider(self, descriptor: ProviderDescriptor) -> bool:
        if self.privacy_mode:
            return descriptor.is_local
        return descriptor.is_local or self.allow_cloud_failover


class BaseProvider(ABC):
    descriptor: ProviderDescriptor
    config: ProviderConfig

    def __init__(self, config: ProviderConfig | None = None) -> None:
        self.config = config or ProviderConfig()

    @abstractmethod
    def get_status(self) -> ProviderHealth:
        """Return honest runtime availability without performing external network calls."""


class SpeechToTextProvider(BaseProvider, ABC):
    @abstractmethod
    async def transcribe(
        self,
        audio_bytes: bytes,
        language: str | None = None,
    ) -> tuple[str, ProcessingMetadata]:
        """Transcribe audio bytes. Implemented in Phase 2."""


class RefinementProvider(BaseProvider, ABC):
    @abstractmethod
    async def refine(
        self,
        text: str,
        mode: str,
        language: str | None = None,
    ) -> tuple[str, ProcessingMetadata]:
        """Refine transcript text. Implemented in Phase 4."""
