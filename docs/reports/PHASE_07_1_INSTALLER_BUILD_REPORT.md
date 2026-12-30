# VaaniFlow — Phase 7.1 Installer Build & Verification Report

**Date:** 2026-12-30  
**Classification:** **`CONDITIONALLY READY FOR INTERNAL BETA`**  
*(Both actual Windows x64 NSIS `.exe` installers are generated, SHA-256 checksummed, and backed by a verified standalone PyTorch-free PyInstaller `onedir` backend tested under a stripped `PATH`. Clean-machine VM installation, Authenticode code signing, remote `hinglish-swift` hosting, and physical human microphone acceptance remain pending.)*

---

## 1. Generated Installers (`dist/releases/v0.1.0/`)

| Edition | Path | Size | SHA-256 | Signing |
|---|---|---|---|---|
| **Lite** | `dist/releases/v0.1.0/VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` | **`78.93 MB`** | `ba891bd1cb44b1686ec15700b2f22d30ef509bb86b3cf7a16faf4095bd7581c9` | Unsigned (Internal Beta) |
| **Complete Offline** | `dist/releases/v0.1.0/VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` | **`552.73 MB`** | `8178aa2337f83b036b0513af19f969eb5077f45ee1f1102204b4805cd5d1bbfc` | Unsigned (Internal Beta) |

*All 8 release artifacts are checksummed in `dist/releases/v0.1.0/SHA256SUMS.txt`.*

---

## 2. Standalone Backend Packaging (`PyInstaller 6.22.3`, `onedir`, PyTorch-Free)

- **Isolated Build Venv:** `D:\DevCache\pyinstaller-venv` (kept separate from `backend/.venv`; zero PyTorch/Transformers/CUDA)
- **Sidecar Spec:** `backend/vaaniflow-backend.spec` + `backend/sidecar_main.py`
  - Fixed `console=False` `None` `stdout`/`stderr` crash (`log_config=None` + safe `os.devnull` stream redirect).
  - Fixed frozen SQLite migrations lookup (`sys._MEIPASS / "migrations"` in `backend/app/database/migrations.py`).
- **Output Size:** `vaaniflow-backend.exe` (`12.1 MB`) + `_internal/` (`282.8 MB` total `onedir` runtime).
- **Verified Directly Under Stripped PATH (`C:\Windows\System32;C:\Windows`):**
  - `STANDALONE_HEALTH=True`
  - `DB_CONNECTED=True` (`0001_initial_schema, 0002_phase2_transcripts, 0003_phase4_personalization`)
  - `INSTALLED=tiny,base,small,hinglish-swift`
  - `hinglish-swift`: `status=completed`, `1314.5 ms` → `"Create a rest API using fast API, postgreSQL, Python and JWT authentication with the payment gateway."`
  - `small`: `status=completed`, `3627.4 ms` → `"Create a REST API using FastAPI, PostgreSQL, Python and JWT authentication with a payment gateway."`

---

## 3. Tauri Sidecar Integration & Regression

- Added `maybe_spawn_sidecar()` (`CREATE_NO_WINDOW`, skips if external backend already on `127.0.0.1:8765`) and `terminate_owned_sidecar()` (terminates only owned PID via `taskkill /T /F /PID`) in `desktop/src-tauri/src/lib.rs`.
- Rust unit tests: **6/6 passed** (`0`).
- Rust Clippy (`--all-targets -j 2`): **`0` errors, `0` warnings**.
- Optimized release binary: `D:\DevCache\vaaniflow-target\release\vaaniflow-desktop.exe` (`8m 38s` cold, `2m 29s` warm).
- Frontend production build (`vite build`): clean (`9.39s`).

---

## 4. Cleanup & Preserved Data

- Removed disposable staging/build dirs (`desktop/src-tauri/resources`, `D:\DevCache\pyinstaller-build`, `pyinstaller-pip-cache`, `pyinstaller-tmp`).
- Preserved: both `.exe` installers, `RELEASE_MANIFEST.json`, `MODEL_MANIFEST.json`, `SBOM.json`, `SHA256SUMS.txt`, `D:\VaaniFlowData\models` (`tiny`/`base`/`small`/`hinglish-swift`), and `backend/.venv`.

---

## 5. Remaining Limitations & Manual Testing

- **Unsigned installers:** Windows SmartScreen may show an "Unknown Publisher" notice during internal beta testing. Do not disable Windows security protections.
- **Clean-machine VM test:** `BLOCKED` (no clean disconnected Windows VM/Sandbox verified yet).
- **WebView2 offline installer:** Configured as `downloadBootstrapper` in this build; true zero-internet clean-machine WebView2 bootstrap requires bundling Microsoft's standalone `MicrosoftEdgeWebView2RuntimeInstallerX64.exe`.
- **Remote `hinglish-swift` download for Lite:** `BLOCKED` (no approved HTTPS release endpoint yet).
- **Human microphone acceptance:** Pending user test of the installed `.exe` on real English & Hinglish speech.
