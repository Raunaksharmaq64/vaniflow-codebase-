# VaaniFlow — Phase 7.6.2: Installed Transcription Runtime Fix Report

**Date:** 2026-12-30  
**Status:** **Root Cause Identified, Fixed, Rebuilt & Verified with Real Installed English + Hinglish Inference**  
**Classification:** **`INTERNAL BETA READY (REAL INSTALLED INFERENCE VERIFIED — PHYSICAL MIC CHECK PENDING)`**

## 1. Exact Confirmed Exception & Root Cause

### Before Fix (Reproduced on Phase 7.6.1 Installed Offline Edition)
- `GET /api/v1/stt/models` returned:
  - `base`: `C:\Users\Sahil\AppData\Local\VaaniFlow\models\base` → **`completed`** (`1739.5 ms`, `RTF=0.245`)
  - `small`: `\\?\C:\Users\Sahil\AppData\Local\VaaniFlow\resources\models\small` → **`failed`** (`35 ms`)
  - `hinglish-swift`: `\\?\C:\Users\Sahil\AppData\Local\VaaniFlow\resources\models\hinglish-swift` → **`failed`** (`23 ms`)
- Exact verbatim exception from `faster_whisper/transcribe.py:689` (`ctranslate2.models.Whisper`):
  ```text
  RuntimeError: Unable to open file 'model.bin' in model '\\?\C:\Users\Sahil\AppData\Local\VaaniFlow\resources\models\small'
  RuntimeError: Unable to open file 'model.bin' in model '\\?\C:\Users\Sahil\AppData\Local\VaaniFlow\resources\models\hinglish-swift'
  ```
- **Root cause:** Tauri's `app.path().resource_dir()` returns a canonicalized Windows extended-length verbatim path (`\\?\C:\...`). CTranslate2's native C++ loader cannot open `model.bin` under a `\\?\` prefix. All packaged runtime libraries (`faster_whisper`, `ctranslate2`, `onnxruntime`, `silero_vad_v6.onnx`, `av`, `numpy`, `tokenizers`, VC++ DLLs) were already intact and functioning (proven by `base` completing cleanly on the exact same installed process).

## 2. Files Modified

- `desktop/src-tauri/src/supervisor.rs` — Added `strip_windows_verbatim_prefix()` (handles `\\?\` and `\\?\UNC\`) + unit test.
- `desktop/src-tauri/src/lib.rs` — Applied `strip_windows_verbatim_prefix()` in `find_bundled_models_dir()`.
- `backend/app/core/paths.py` — Added `normalize_local_path()` stripping `\\?\` and `\\?\UNC\` before `Path.resolve()`.
- `backend/app/stt/models.py` — Normalized `models_dir` and `bundled_models_dir` via `normalize_local_path()`.
- `backend/app/stt/engine.py` — Normalized `model_path` before calling `WhisperModel(str(model_path), ...)`.
- `backend/app/stt/jobs.py` — Improved privacy-safe error diagnostics to report the failing stage (`model_load` vs `decode`) and log `model`, `lang`, `stage`, and exception type without exposing transcripts, audio, or tokens.
- `backend/tests/test_phase761_auth_and_models.py` — Added `test_normalize_local_path_strips_windows_verbatim_prefix`.

## 3. Verification Results

### Automated Regression Suites (**77/77 verified**)
- **Backend:** `ruff check` `0` errors · `pytest` **45/45 passed** (`48.16s`)
- **Rust:** `cargo fmt --check` `0` · `cargo check -j 2` `0` · `cargo clippy -j 2 -- -D warnings` `0` · `cargo test --lib -j 2` **10/10 passed**
- **Frontend:** Unchanged since verified Phase 7.6.1 run (`tsc` `0`, `eslint` `0`, `vitest` **22/22**, `vite build` `0`).

### Fresh Unsigned NSIS Installers (`dist/releases/v0.1.0/`)
Previous Phase 7.6.1 installers archived into `dist/releases/v0.1.0/previous/`.

| Installer | Size | SHA-256 |
|---|---:|---|
| `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` | `78.93 MiB` (`82,766,502` B) | `ab2dabfdc6424fb6ca3517531bb09cae8d926350c61b2f2e780b56a31444384c` |
| `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` | `552.66 MiB` (`579,508,338` B) | `ee2e5d0a2f4915108d7de60e3c19f0025d92c31b464663f2fd8e42442f7ccd49` |

### Frozen Sidecar Smoke Test (Minimal `PATH`, Deliberate `\\?\` Input Path)
- `small` (`en`): `status=completed`, `total_ms=6303`, `proc_ms=3774.6`, `rtf=0.532`, `rss_mb=393.9`
  - Output: `"My name is Rohan Naksharma. I am developing an offline voice typing application called VaniFlow."`
- `hinglish-swift` (`hi-en`): `status=completed`, `total_ms=2072`, `proc_ms=1137.7`, `rtf=0.16`, `rss_mb=393.9`
  - Output: `"My name is rowing naak sharma. I am developing an offline voice typing application called varni flow."`

### Actual Installed Offline Edition Verification (No Dev Scripts / No `VAANIFLOW_DATA_DIR`)
- Silent install exit code: `0`
- Launched `C:\Users\Sahil\AppData\Local\VaaniFlow\vaaniflow-desktop.exe` (PID `46228`)
- `TOKEN_REFRESHED=True`
- Resolved model paths (no `\\?\` prefix):
  - `base` → `C:\Users\Sahil\AppData\Local\VaaniFlow\models\base`
  - `small` → `C:\Users\Sahil\AppData\Local\VaaniFlow\resources\models\small`
  - `hinglish-swift` → `C:\Users\Sahil\AppData\Local\VaaniFlow\resources\models\hinglish-swift`
- Fixture: `D:\VaaniFlowData\benchmark_samples\en_intro_david.wav` (`7.09s`)
- **`small` (`en`):** `status=completed`, `total_ms=6818`, `proc_ms=4243.1`, `rtf=0.598`
  - `"My name is Rohan Naksharma. I am developing an offline voice typing application called VaniFlow."`
- **`hinglish-swift` (`hi-en`):** `status=completed`, `total_ms=2079`, `proc_ms=1232.6`, `rtf=0.174`
  - `"My name is rowing naak sharma. I am developing an offline voice typing application called varni flow."`
- Stale `D:\VaaniFlowData\session.token`: rejected with **`401`**
- Disabled `/api/v1/live/sessions`: returns **`404`**

## 4. Remaining Limitations / Manual Acceptance
- Physical microphone recording and live target-window text insertion (e.g., Notepad) remain for user confirmation in the freshly installed app.
- External release items unchanged: clean disconnected Windows VM test, official offline WebView2 bundling, public `hinglish-swift` download endpoint for Lite Edition, Authenticode signing, legal doc approval, and 60-sample human WER/CER benchmark.
