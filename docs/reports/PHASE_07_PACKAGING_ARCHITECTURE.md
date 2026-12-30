# VaaniFlow — Phase 7 Packaging Architecture Decision Record

**Date:** 2026-12-30  
**Version:** `0.1.0`

## Decisions

1. **Installer Format:** Tauri v2 **NSIS** (`currentUser`, no administrator elevation required by default).
2. **Dual Editions via Single Codebase:**
   - `desktop/src-tauri/tauri.lite.conf.json` (`downloadBootstrapper` for WebView2, zero bundled model weights).
   - `desktop/src-tauri/tauri.offline.conf.json` (`offlineInstaller` for WebView2, bundles `small` `463.69 MB` + `hinglish-swift` `77.69 MB`).
3. **Backend Sidecar Strategy:** **PyInstaller `onedir`** (preferred over `onefile` to avoid extraction delay and antivirus false positives), launched by `desktop/src-tauri/src/supervisor.rs` with explicit executable path & loopback-only `127.0.0.1:8765`. *Status: BLOCKED pending user approval to install PyInstaller into a dedicated release venv.*
4. **Hinglish Swift Distribution:** No official Oriserve CTranslate2 endpoint exists. **Never** invent URLs or download untrusted third-party conversions. Complete Offline bundles the locally converted SHA-256-verified artifact; Lite remote download of `hinglish-swift` is honestly marked **`BLOCKED`** pending approved HTTPS release hosting.
5. **Storage Separation:** Read-only binaries in install dir; writable SQLite DB, settings, session token, and downloaded models in `%LOCALAPPDATA%\VaaniFlow` (overrideable via `VAANIFLOW_DATA_DIR`). Zero hardcoded `D:\` paths.
6. **Code Signing:** Unsigned internal-beta installers only until an Authenticode certificate is acquired.
