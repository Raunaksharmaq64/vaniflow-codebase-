# VaaniFlow — Phase 1 Security Audit

**Date:** 2026-12-30  
**Scope:** Backend (`backend/`), Desktop UI (`desktop/src/`), Tauri v2 shell (`desktop/src-tauri/`), Dependencies (`npm audit`).

## 1. Architecture & Privacy Controls Verified

- **Loopback-only binding:** Backend defaults to `127.0.0.1:8765`.
- **Session authentication:** All `/api/v1/*` routes enforce `X-VaaniFlow-Token` using `hmac.compare_digest` constant-time comparison (`401` on missing/invalid token).
- **Zero hardcoded secrets:** No API keys, passwords, or static session tokens exist in source code or Vite output.
- **Secret redaction:** Structured JSON logger redacts `Bearer`, `api_key`, `token`, `secret`, `password`, `authorization`, `X-VaaniFlow-Token`, `gsk_*`, `AIza*`, and `sk-*` patterns.
- **Restrictive CORS:** Allows only configured local origins (`1420`, `5173`, `tauri://localhost`) with `GET`, `PATCH`, `OPTIONS`. External origins are blocked.
- **Privacy Mode enforcement:** Backend rejects switching to `cloud` transcription mode while `privacy_mode=true` (and rejects re-enabling `privacy_mode` while `cloud` is selected).
- **No external egress in Phase 1:** Zero microphone activation, zero Whisper model downloads, zero external AI calls, zero telemetry.
- **Tauri least-privilege capabilities & CSP:** `desktop/src-tauri/capabilities/default.json` grants only `core:default` and window show/hide/focus/close. CSP restricts network/scripts/styles to `'self'` and loopback `127.0.0.1:8765`.
- **Input validation:** Strict Pydantic v2 `extra="forbid"`, `shortcut_hotkey` whitespace validator, and `jsonable_encoder` in `422` handler prevent unexpected crashes.

## 2. Dependency Audit Summary

### Production Runtime Dependencies (`npm audit --omit=dev`)
- **Critical:** `0`
- **High:** `0`
- **Moderate:** `0`
- **Low:** `0`
- **Total:** `0`

### Development-Only Dependencies (`npm audit` — NOT shipped in desktop bundle)
- **Critical (`3`):** `vitest@2.1.9` (direct devDep) and its transitive `tinypool`, `vite`
- **High (`2`):** `jsdom@25.0.1` (direct devDep) and its transitive `parse5`
- **Moderate (`3`):** `@vitest/mocker`, `esbuild`, `vite-node`
- **Applicability:** Strictly test/build-time tooling on local developer machines; none of these packages are included in `dist/` or the Tauri desktop binary.
- **Remediation / Deferral:** Requires breaking major version upgrades (`vitest` `2.x` → `5.x`, `jsdom` `25.x` → newer). Deferred to avoid blind `npm audit fix --force` regressions in Phase 1; scheduled for dedicated dev-tooling upgrade with full test verification.

### Rust (`cargo audit`) & Python (`pip-audit`)
- `cargo audit`: **BLOCKED** (Rust/Cargo not installed).
- `pip-audit`: Not installed in `.venv` (not added to keep runtime venv minimal; backend depends only on `fastapi`, `uvicorn`, `pydantic`, `pydantic-settings`).
