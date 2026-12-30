# VaaniFlow — Phase 6 Installer Readiness Assessment (Phase 7 Prep)

**Date:** 2026-12-30  
**Scope:** Preparation & architecture checklist only — no production installer built in Phase 6.

## Readiness Checklist

| Item | Status | Notes |
|---|---|---|
| Portable data directory resolver | **READY** | `backend/app/core/paths.py` defaults to `%LOCALAPPDATA%\VaaniFlow` with `VAANIFLOW_DATA_DIR` override; zero hardcoded `D:\` paths |
| PyTorch-free backend | **READY** | `backend/.venv` (`366.3 MB`) contains zero `torch`/`transformers`/`safetensors` |
| Bundled Python runtime strategy | **PLANNED (Phase 7)** | Package Python embedded runtime or PyInstaller/Nuitka sidecar so end users never install Python manually |
| WebView2 dependency | **READY** | Preinstalled on Windows 11; Tauri v2 bootstrapper handles missing WebView2 on Windows 10 |
| Model distribution & first-run setup | **READY** | `VoiceEngineSetupModal` already supports explicit user-approved download to managed `models/` dir (`local_files_only=True` afterward) |
| Offline license & attribution notices | **READY** | MIT (`whisper` / `faster-whisper` / `ctranslate2`) + Apache-2.0 (`Oriserve/Whisper-Hindi2Hinglish-Swift` `README.md` preserved) |
| Clean uninstall & user data retention | **PLANNED (Phase 7)** | Installer should remove binaries while prompting before deleting `%LOCALAPPDATA%\VaaniFlow` (history, dictionary, downloaded models) |
| Auto-updater | **DEFERRED** | Not implemented in Phase 6 |
