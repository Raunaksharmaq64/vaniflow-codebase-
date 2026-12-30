# VaaniFlow — Testing Strategy

## 1. Automated Test Layers

1. **Backend (`backend/tests/`):**
   - Tooling: `pytest`, `httpx` (`TestClient`), `ruff`.
   - Coverage: `/health`, session-token authentication (401 on missing/bad token, 200 on valid), invalid payload validation (422), settings GET/PATCH & SQLite persistence across app re-initialization, migration idempotency, provider status reporting, secret log redaction.
2. **Frontend (`desktop/tests/`):**
   - Tooling: `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `eslint`, `tsc --noEmit`, `vite build`.
   - Coverage: App shell rendering, sidebar navigation across all 6 pages, theme switching (dark/light), backend connected & disconnected states, settings persistence integration, error boundary fallback, honest unavailable/planned feature labels.
3. **Rust / Tauri (`desktop/src-tauri/`):**
   - Tooling: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`.
   - Executed automatically by `scripts/test.ps1` once Rust, MSVC Build Tools, and Windows SDK are installed.

## 2. Manual Desktop Verification

Until native Rust/Tauri compilation is unblocked, WebOnly mode (`.\scripts\dev.ps1 -WebOnly`) verifies full UI ↔ FastAPI ↔ SQLite integration. Once Rust/MSVC/Windows SDK are installed, verify native window lifecycle, system tray show/hide/quit, and backend connectivity.

