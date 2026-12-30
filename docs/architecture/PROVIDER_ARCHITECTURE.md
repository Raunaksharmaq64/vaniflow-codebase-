# VaaniFlow — Provider Architecture

## 1. Goals

Provide clean, extensible abstract contracts for future speech-to-text (STT) and AI text refinement engines without coupling the API or UI to any single vendor.

## 2. Planned Providers

| Category | Provider ID | Type | Languages | Phase 1 Status |
|---|---|---|---|---|
| STT | `faster_whisper` | Local (CPU INT8) | `en`, `hi`, `hi-en` | `not_implemented` |
| STT | `groq_whisper` | Cloud API | `en`, `hi`, `hi-en` | `not_implemented` |
| STT | `sarvam_ai` | Cloud API | `hi`, `hi-en`, `en` | `not_implemented` |
| Refinement | `gemini` | Cloud API | `en`, `hi`, `hi-en` | `not_implemented` |
| Refinement | `groq_llm` | Cloud API | `en`, `hi`, `hi-en` | `not_implemented` |

## 3. Core Contracts

Defined in `backend/app/providers/base.py`:
- `ProviderDescriptor`: static metadata (id, display name, category, local/cloud flag, supported languages, capabilities).
- `ProviderConfig`: runtime configuration including timeout, cancellation support flag, and enabled state.
- `ProviderHealth`: honest runtime readiness (`status`: `not_implemented | unavailable | ready`, `configured`, `reason`).
- `ProcessingMetadata`: structured execution metadata (provider id, elapsed ms, language, privacy mode respected) — never includes raw audio or secrets.
- `SpeechToTextProvider` (ABC): `get_status()`, `transcribe()` (raises `NotImplementedError` in Phase 1).
- `RefinementProvider` (ABC): `get_status()`, `refine()` (raises `NotImplementedError` in Phase 1).
- `FailoverPolicy`: future routing policy contract that strictly enforces `privacy_mode=True` → local-only, never cloud failover.

## 4. Phase 1 Guarantee

- Zero external HTTP requests.
- Zero Whisper model downloads.
- Zero API keys required to start the backend or desktop app.

