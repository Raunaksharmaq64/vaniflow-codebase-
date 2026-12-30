# AGENTS.md — VaaniFlow Permanent Engineering Protocol

This document defines mandatory, permanent rules for every AI engineering session working on **VaaniFlow**.

## Mandatory Pre-Work Reading

Before making any modification, every agent MUST:

1. Read `AGENTS.md` (this file).
2. Read `docs/progress/CURRENT_PROGRESS.md`.
3. Read relevant architecture and implementation documentation under `docs/`.
4. Inspect the existing source files relevant to the task before editing.

## Engineering Rules

1. **Preserve Working Code:** Never blindly overwrite working functionality or existing user configuration.
2. **No Fake Completion:** Never introduce mock functionality, fabricated metrics, or fake data and report it as completed.
3. **No Hardcoded Secrets:** Never hardcode credentials, API keys, passwords, or access tokens in source code, configs, tests, or frontend bundles.
4. **Log Privacy:** Never expose private audio, transcription text, tokens, or secrets in application logs.
5. **Backward Compatibility:** Maintain backward compatibility for API contracts, database schemas, and user settings where reasonably possible.
6. **Modular Architecture:** Follow strict separation of concerns across `desktop/src`, `desktop/src-tauri`, and `backend/app`.
7. **Verify Every Change:** Run all relevant automated tests, type checks, and linters after every implementation.
8. **Fix Regressions:** Fix regressions introduced by the current task before finishing.
9. **Update Documentation:** Update `docs/progress/CURRENT_PROGRESS.md`, `CHANGELOG.md`, and relevant architecture docs after every phase or material change.
10. **Track Debt & Blockers:** Record unresolved bugs, missing dependencies, technical debt, and blockers honestly.
11. **Honest Phase Status:** Never mark a phase complete without executing and verifying its Definition of Done.
12. **No External Deployment:** Never deploy externally (Vercel, VPS, cloud hosting, package registries) without explicit user approval.
13. **No Destructive Actions:** Never perform destructive filesystem, git, or database operations without explicit user approval.
14. **Windows & Low-Resource First:** Prioritize Windows 10/11 compatibility and low resource usage (target hardware: AMD Ryzen 5, 8 GB RAM, no dedicated GPU).
15. **Explicit Consent for External AI:** Never silently send audio or text to external AI providers. Privacy Mode must strictly forbid cloud processing and cloud failover.
16. **Accurate Reporting:** Maintain accurate implementation reports based strictly on actual command outputs and execution results.

## Architecture Quick Reference

- **Desktop shell:** Tauri v2 + Rust (`desktop/src-tauri/`)
- **Desktop UI:** React + TypeScript (strict) + Vite + Tailwind CSS + Lucide icons (`desktop/src/`)
- **Local API backend:** Python + FastAPI + Uvicorn + Pydantic + Pydantic Settings (`backend/app/`)
- **Local database:** SQLite with versioned migrations in OS app data directory (`%LOCALAPPDATA%\VaaniFlow\vaaniflow.db` on Windows)
- **Backend bind default:** `127.0.0.1:8765` (localhost-only, session-token authenticated)
- **Development scripts:** `scripts/doctor.ps1`, `scripts/setup.ps1`, `scripts/dev.ps1`, `scripts/test.ps1`

## Phase Discipline

Do not begin the next roadmap phase unless explicitly instructed by the user. See `docs/progress/PROJECT_ROADMAP.md` for phase boundaries.

## Cross-Platform Readiness (Windows, Android, iOS)

VaaniFlow is Windows-first in Phases 1–7, but all core architecture must stay ready for future Android and iOS clients without introducing mobile dependencies during Phase 1:

1. **OS-Independent Core:** Keep core business logic, validation, settings schemas, and orchestration independent of Windows-specific APIs.
2. **Adapter Isolation:** Isolate OS-specific capabilities (audio capture, global hotkeys, text insertion/IME, credential storage, tray/lifecycle, app data paths) behind dedicated platform adapters.
3. **Mobile-Compatible API Contracts:** Keep versioned `/api/v1` schemas JSON-serializable, stateless per request, and free of desktop-only assumptions.
4. **Platform-Independent Providers:** Keep STT and AI refinement interfaces (`SpeechToTextProvider`, `RefinementProvider`) decoupled from desktop runtimes so mobile-compatible inference engines (e.g., ONNX/whisper.cpp/Core ML/Metal) and cloud APIs can plug in later.
5. **Android IME Readiness:** Future Android integration will use a native Input Method Service (IME) for system-wide voice typing.
6. **iOS Extension Constraints:** Future iOS integration must respect keyboard extension memory limits, sandboxing, and microphone access restrictions (requiring the host app for recording when restricted).
7. **Sync-Ready Local Storage:** Preserve stable string IDs (`TEXT PRIMARY KEY`), ISO-8601 UTC timestamps, and explicit schemas so optional future cloud sync can be layered cleanly without breaking local-first privacy.
8. **Consistent Privacy & Security:** Privacy Mode (strictly local-only, no cloud failover), explicit user consent, zero silent recording, and OS-backed secure credential storage (Windows Credential Manager, Android Keystore, iOS Keychain) must remain consistent across all platforms.

## Permanent UI/UX & Design Engineering Protocol

All current and future UI work on **VaaniFlow** MUST follow the design system documented under `docs/design/`:

1. **Product-Grade Visual Language:** Calm, formal, desktop-native productivity UI inspired by the craft of Apple, Linear, and Raycast without copying branding or assets. Solid surfaces and 1 px hairline borders only — no AI gradients, neon glow, excessive glassmorphism, emoji UI icons, or decorative clutter.
2. **Centralized Semantic Tokens:** Use CSS custom properties in `desktop/src/styles/index.css` mapped via Tailwind CSS v4 (`@theme inline`) for both dark (`#0C0D10` / `#15171C` / `#1D2026` / `#292C34` / `#7465ED`) and light (`#F5F6F8` / `#FFFFFF` / `#E1E4E9` / `#5948D6`) themes, plus semantic states (`success`, `warning`, `error`, `info`, `recording`, `processing`, `offline`). Never hardcode ad-hoc hex colors in components.
3. **Locally Bundled Typography:** `Geist Sans` (display/headings), `Inter Variable` (UI/body), `JetBrains Mono Variable` (technical data/keycaps/diagnostics), and `Noto Sans Devanagari` (Hindi/Hinglish fallback). Zero CDN font requests. Use `tabular-nums` for metrics, versions, ports, and timers.
4. **Purposeful Motion & Reduced Motion:** Use `framer-motion` (wrapped in `<MotionConfig reducedMotion="user">`) and CSS transitions for restrained, responsive transitions (120–160ms micro, 180–260ms component, 220–320ms page). Never block user interaction or fake live audio telemetry.
5. **Selective Three.js Policy:** Never load Three.js on startup in Phase 1 or while idle in the tray. When introduced for real audio-reactive features (Phase 2+), lazy-load it, use restrained solid materials, cap DPR, dispose GPU resources on unmount, and provide Canvas/CSS fallbacks.
6. **Accessibility (WCAG 2.2 AA):** Maintain verified contrast ratios (≥ 4.5:1 normal text, ≥ 3:1 large/UI), non-color status indicators, logical keyboard tab order, visible `:focus-visible` rings, ARIA live regions, and proper Devanagari line clearance.
7. **Design Documentation:** Keep `docs/design/DESIGN_SYSTEM.md`, `COLOR_AND_TYPOGRAPHY.md`, `MOTION_GUIDELINES.md`, `DESKTOP_UX_GUIDELINES.md`, `ACCESSIBILITY_GUIDELINES.md`, and `COMPONENT_LIBRARY.md` synchronized with any visual system changes.

## Permanent Accuracy, Offline Inference & Performance Engineering Protocol

1. **Strictly Offline Core:** Speech recognition, audio enhancement, transliteration, personal dictionary corrections, and deterministic text refinement MUST work offline after explicitly authorized model installation. Zero mandatory cloud APIs, API keys, remote telemetry, or silent cloud fallback.
2. **No Automatic Model Downloads:** Never download Whisper weights (`tiny`, `small`, etc.) or local LLM GGUF models without explicit user approval. Keep model storage on the configured `VAANIFLOW_DATA_DIR` volume (`D:\VaaniFlowData\models`).
3. **Separate Pipeline Stages:** Keep raw ASR output (`raw_text`), language normalization/transliteration (`normalized_text`), and user-approved refinement (`refined_text`) distinguishable so recognition errors are never confused with transliteration or refinement errors.
4. **Honest Accuracy Reporting:** Never fabricate WER/CER percentages, confidence scores, or benchmark latencies. Clearly distinguish automated unit/API tests from real physical microphone evaluation.
5. **Conservative Audio Processing:** Avoid aggressive noise gating that strips quiet consonants; keep DC offset removal and bounded peak normalization optional and measurable.
6. **Hardware Discipline:** Tune defaults for AMD Ryzen 5 / 8 GB RAM (CPU INT8, controlled threads, single loaded model, bounded queues, lazy Three.js). Use `cargo ... -j 2` on native builds and keep Cargo/Rust caches on `D:\DevCache`.
