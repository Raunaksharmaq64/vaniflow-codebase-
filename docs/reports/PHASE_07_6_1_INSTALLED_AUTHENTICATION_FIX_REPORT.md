# VaaniFlow — Phase 7.6.1: Installed Application Authentication & Backend Connectivity Fix Report

**Date:** 2026-12-30  
**Status:** **Root Cause Identified, Fixed, Rebuilt & Verified on Installed Offline Edition**  
**Classification:** **`INTERNAL BETA READY (CODE & INSTALLER VERIFIED — MANUAL MIC/UI ACCEPTANCE PENDING)`**

## 1. Confirmed Root Causes

1. **Session-Token Data-Directory Mismatch (P0 Release Blocker):**
   - The installed `vaaniflow-desktop.exe` spawned `resources\backend\vaaniflow-backend.exe` without passing `VAANIFLOW_DATA_DIR`, so the backend created and used `%LOCALAPPDATA%\VaaniFlow\session.token`.
   - Meanwhile, `read_local_session_token()` in `desktop/src-tauri/src/lib.rs` had an implicit fallback `else if PathBuf::from(r"D:\VaaniFlowData").exists()`, causing the native app to read the stale developer token from `D:\VaaniFlowData\session.token` (`tokens_equal=False`, `401 Unauthorized` on every authenticated API call).
2. **Bundled Offline Models Invisible to Backend (P0 Release Blocker for Complete Offline Edition):**
   - `tauri.offline.conf.json` bundles `small` and `hinglish-swift` under `<install_dir>\resources\models\`, but `ModelManager` only inspected `%LOCALAPPDATA%\VaaniFlow\models\`.
3. **Startup Token Synchronization Race & Non-Atomic Token Write:**
   - `App.tsx` performed a single un-retried startup check immediately on mount before the spawned sidecar finished initializing (~2.2s cold start).
   - `backend/app/core/security.py` wrote `session.token` directly via `write_text()` instead of atomic temp-file replacement.
4. **Packaged Backend `.env` Isolation & Dev Script Alignment:**
   - `backend/app/core/config.py` loaded `_REPO_ROOT_ENV` unconditionally even when frozen.
   - `scripts/dev.ps1` read `session.token` from `%LOCALAPPDATA%\VaaniFlow` instead of respecting `$env:VAANIFLOW_DATA_DIR`.

## 2. Files Modified

- `desktop/src-tauri/src/supervisor.rs` — Added pure, unit-testable `resolve_data_dir_from()`, `resolve_data_dir()`, and `resolve_session_token_path()` (explicit `VAANIFLOW_DATA_DIR` override → `%LOCALAPPDATA%\VaaniFlow`; zero implicit `D:\VaaniFlowData` fallback) plus 3 unit tests.
- `desktop/src-tauri/src/lib.rs` — Added `find_bundled_models_dir()`. Updated `maybe_spawn_sidecar()` to pass `VAANIFLOW_DATA_DIR`, `--data-dir`, `VAANIFLOW_ENV=production`, `VAANIFLOW_BUNDLED_MODELS_DIR`, and `--bundled-models-dir` explicitly to the owned sidecar. Updated `read_local_session_token()` to use the exact same `resolve_data_dir()`.
- `backend/sidecar_main.py` — Added `--data-dir` and `--bundled-models-dir` CLI options applied before importing `app.main`, defaulting `VAANIFLOW_ENV=production`.
- `backend/app/core/config.py` — Added `bundled_models_dir: Path | None`, disabled `.env` loading when `sys.frozen` is true, and defaulted `env` to `production` when frozen.
- `backend/app/core/security.py` — Atomic `session.token` persistence using temporary sibling file + `os.replace()`.
- `backend/app/stt/models.py` — Added optional read-only `bundled_models_dir` fallback to `ModelManager` (prefers writable user models dir, never duplicates files, never deletes bundled installation assets).
- `backend/app/main.py` — Passed `bundled_models_dir=cfg.bundled_models_dir` into `ModelManager`.
- `desktop/src/App.tsx` — Added bounded startup auth readiness retry loop (up to 12 attempts in native Tauri mode) and automatic single token re-read on `401` after backend restart/rotation.
- `scripts/dev.ps1` — Updated dev WebOnly token lookup to honor `$env:VAANIFLOW_DATA_DIR`.
- `backend/tests/test_phase761_auth_and_models.py` — Added 3 regression tests (atomic token + Unicode/space paths, bundled model discovery & delete protection, API auth + bundled models + disabled Live Mode `404`).

## 3. Verification Results

### Automated Regression Suites (**75/75 passed**)
- **Backend:** `ruff check` `0` errors · `pytest` **44/44 passed** (`62.08s`)
- **Frontend:** `tsc --noEmit` `0` · `eslint src` `0` · `vitest run` **22/22 passed** (`10.66s`) · `vite build` `0` (`6.59s`)
- **Rust:** `cargo fmt --check` `0` · `cargo check -j 2` `0` · `cargo clippy -j 2 -- -D warnings` `0` · `cargo test --lib -j 2` **9/9 passed**

### Standalone Frozen Backend Smoke Test (Minimal `PATH`, Space-Containing Temp Data Dir)
- `startup_ms=2268`, `bad_token=401`, `db_connected=True`, `schema=0003_phase4_personalization`, `installed_models=small,hinglish-swift`, `live_status=404`, `rss_mb=87.2`

### Fresh Unsigned NSIS Installers (`dist/releases/v0.1.0/`)
Previous Phase 7.6 installers archived into `dist/releases/v0.1.0/previous/`.

| Installer | Size | SHA-256 |
|---|---:|---|
| `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` | `78.94 MiB` (`82,771,482` B) | `879891ce5d594cce01cccbcae1156deae54b0cf8b4675aa16317bdc638f18abb` |
| `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` | `552.64 MiB` (`579,481,243` B) | `5c7483f33c120e4302b02b1979668d51adbe9ba9d385fd333aaa2c865b4eebaa` |

### Actual Installed Offline Edition Verification (No Dev Scripts / No `VAANIFLOW_DATA_DIR`)
- Silent install exit code: `0`
- Launched `C:\Users\Sahil\AppData\Local\VaaniFlow\vaaniflow-desktop.exe` (PID `37456`)
- Automatically spawned `C:\Users\Sahil\AppData\Local\VaaniFlow\resources\backend\vaaniflow-backend.exe` (PID `43216`)
- `TOKEN_REFRESHED=True` (fresh atomic write to `%LOCALAPPDATA%\VaaniFlow\session.token`)
- Authenticated `/api/v1/system/status`: `200`, `db_connected=True`, `schema=0003_phase4_personalization`
- Authenticated `/api/v1/stt/models`: `installed_models=base,small,hinglish-swift` (`small` and `hinglish-swift` discovered directly from `resources\models\`)
- Stale `D:\VaaniFlowData\session.token`: rejected with **`401`**
- Disabled `/api/v1/live/sessions`: returns **`404`**

## 4. Branding Status
- `Made by Raunak Sharma` is rendered once globally in `AppLayout.tsx` (footer of all views).
- Full attribution (`RS` monogram, portfolio, GitHub, offline legal docs) remains in `AboutPage.tsx`.
- Zero branding text is ever inserted into user transcripts, clipboard, or external apps.

## 5. Remaining External / Manual Items
- Manual interactive desktop check by the user (launch installed VaaniFlow, confirm sidebar shows `Ready`, Settings lists offline models, test global shortcut + mic recording + Notepad insertion).
- Clean disconnected Windows VM installation test, official offline WebView2 runtime bundling, public `hinglish-swift` HTTPS endpoint for Lite Edition, Authenticode code signing, final legal doc approval, and 60-sample human WER/CER benchmark.
