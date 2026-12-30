# VaaniFlow — Phase 6 Security & Privacy Audit

**Date:** 2026-12-30

## Verified Controls

- **Loopback-only API:** Backend binds to `127.0.0.1:8765` (never `0.0.0.0`).
- **Session authentication:** Strong random token (`secrets.token_urlsafe(32)`), constant-time verification (`hmac.compare_digest`), stored in app data dir (`0o600` best-effort).
- **CORS:** Restricted to configured local origins; `allow_credentials=False`.
- **Tauri CSP:** `default-src 'self'; connect-src 'self' http://127.0.0.1:8765 http://localhost:8765; img-src 'self' data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'` (updated in Phase 6 to allow local in-memory `<audio src="blob:...">` playback without relaxing external origins).
- **SQLite:** 100% parameterized queries, `PRAGMA foreign_keys = ON`, `WAL` mode, atomic `SAVEPOINT` migrations.
- **Model storage safety:** Allowlisted `MODEL_CATALOGUE` IDs with resolved parent-directory path-traversal guard (`models.py`).
- **Offline privacy:** `local_files_only=True`, `HF_HUB_DISABLE_TELEMETRY=1`, zero external APIs, zero telemetry, zero hidden microphone recording, in-memory-only diagnostic audio playback.
- **Production dependency audit:**
  - `npm audit --omit=dev --audit-level=moderate` → **`found 0 vulnerabilities`** (exit `0`).
  - **Known dev-only limitation:** Dev-only `vitest@2.1.9`/`jsdom@25.0.1` transitive tree still carries previously reported moderate/high/critical dev findings; major upgrades deferred to avoid breaking tests (never shipped in production bundle).
  - **Production backend:** Confirmed **`PYTORCH_INSTALLED = False`** (`torch`, `transformers`, `safetensors` excluded).
