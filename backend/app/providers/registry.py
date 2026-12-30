"""Phase 1 provider stubs and registry (zero network calls, zero model downloads)."""

from __future__ import annotations

from app.providers.base import (
    BaseProvider,
    ProcessingMetadata,
    ProviderConfig,
    ProviderDescriptor,
    ProviderHealth,
    RefinementProvider,
    SpeechToTextProvider,
)


class _PlannedSTTProvider(SpeechToTextProvider):
    def __init__(
        self,
        descriptor: ProviderDescriptor,
        reason: str,
        timeout_seconds: float = 30.0,
    ) -> None:
        super().__init__(ProviderConfig(enabled=False, timeout_seconds=timeout_seconds))
        self.descriptor = descriptor
        self._reason = reason

    def get_status(self) -> ProviderHealth:
        return ProviderHealth(status="not_implemented", configured=False, reason=self._reason)

    async def transcribe(
        self,
        audio_bytes: bytes,
        language: str | None = None,
    ) -> tuple[str, ProcessingMetadata]:
        raise NotImplementedError(
            f"Provider '{self.descriptor.id}' is not implemented in Phase 1."
        )


class _PlannedRefinementProvider(RefinementProvider):
    def __init__(
        self,
        descriptor: ProviderDescriptor,
        reason: str,
        timeout_seconds: float = 20.0,
    ) -> None:
        super().__init__(ProviderConfig(enabled=False, timeout_seconds=timeout_seconds))
        self.descriptor = descriptor
        self._reason = reason

    def get_status(self) -> ProviderHealth:
        return ProviderHealth(status="not_implemented", configured=False, reason=self._reason)

    async def refine(
        self,
        text: str,
        mode: str,
        language: str | None = None,
    ) -> tuple[str, ProcessingMetadata]:
        raise NotImplementedError(
            f"Provider '{self.descriptor.id}' is not implemented in Phase 1."
        )


def build_default_provider_registry() -> list[BaseProvider]:
    """Instantiate honest stub descriptors for all planned VaaniFlow providers."""
    return [
        _PlannedSTTProvider(
            ProviderDescriptor(
                id="faster_whisper",
                display_name="Faster Whisper (CPU INT8)",
                category="stt",
                is_local=True,
                supported_languages=("en", "hi", "hi-en"),
                capabilities=("offline", "int8_cpu", "lazy_loading"),
            ),
            reason="Planned for Phase 2. No model weights are downloaded in Phase 1.",
            timeout_seconds=60.0,
        ),
        _PlannedSTTProvider(
            ProviderDescriptor(
                id="groq_whisper",
                display_name="Groq Whisper API",
                category="stt",
                is_local=False,
                supported_languages=("en", "hi", "hi-en"),
                capabilities=("cloud", "low_latency"),
            ),
            reason="Planned for Phase 2. External API calls are disabled in Phase 1.",
            timeout_seconds=20.0,
        ),
        _PlannedSTTProvider(
            ProviderDescriptor(
                id="sarvam_ai",
                display_name="Sarvam AI",
                category="stt",
                is_local=False,
                supported_languages=("hi", "hi-en", "en"),
                capabilities=("cloud", "indic_specialized"),
            ),
            reason="Planned for Phase 2. External API calls are disabled in Phase 1.",
            timeout_seconds=25.0,
        ),
        _PlannedRefinementProvider(
            ProviderDescriptor(
                id="gemini",
                display_name="Google Gemini",
                category="refinement",
                is_local=False,
                supported_languages=("en", "hi", "hi-en"),
                capabilities=("cloud", "formatting", "translation", "multilingual"),
            ),
            reason="Planned for Phase 4. External API calls are disabled in Phase 1.",
            timeout_seconds=20.0,
        ),
        _PlannedRefinementProvider(
            ProviderDescriptor(
                id="groq_llm",
                display_name="Groq LLM",
                category="refinement",
                is_local=False,
                supported_languages=("en", "hi", "hi-en"),
                capabilities=("cloud", "fast_refinement", "command_mode"),
            ),
            reason="Planned for Phase 4. External API calls are disabled in Phase 1.",
            timeout_seconds=15.0,
        ),
    ]
