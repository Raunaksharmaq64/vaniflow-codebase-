# VaaniFlow — Phase 6 Baseline Audit

**Date:** 2026-12-30  
**Hardware:** Windows 11, AMD Ryzen 5 (4C/8T), `7.28 GB` RAM total (`1.68 GB` free measured at audit start)  
**Disk Free:** `C:` `15.74 GB` · `D:` `214.95 GB`  
**Git Status:** Workspace is not currently initialized as a `.git` repository.

## Measured Artifact & Footprint Baseline

| Component | Path | Size |
|---|---|---|
| Whisper `tiny` INT8 | `D:\VaaniFlowData\models\tiny` | `74.6 MB` |
| Whisper `base` INT8 | `D:\VaaniFlowData\models\base` | `141.0 MB` |
| Whisper `small` INT8 | `D:\VaaniFlowData\models\small` | `463.7 MB` |
| Hinglish Swift INT8 | `D:\VaaniFlowData\models\hinglish-swift` | `77.7 MB` |
| Backend Python venv | `backend\.venv` | `366.3 MB` (PyTorch-free) |
| Frontend production bundle | `desktop\dist` | `1.5 MB` (total incl. fonts & lazy Three.js) |
| Native Tauri debug binary | `D:\DevCache\vaaniflow-target\debug\vaaniflow-desktop.exe` | `13.08 MB` |

## Audit Findings Fixed in Phase 6

1. **Missing `media-src 'self' blob:` in Tauri CSP** (`desktop/src-tauri/tauri.conf.json`): strict release CSP could block in-memory `<audio src="blob:...">` diagnostic playback. Added `media-src 'self' blob:;`.
2. **Unbounded job tracking dictionary** (`backend/app/stt/jobs.py`): `self._jobs` previously grew indefinitely. Added `_prune_completed_jobs_locked()` with default `max_tracked_jobs=100` (evicting only terminal jobs).
3. **Portable storage paths verified** (`backend/app/core/paths.py`): Zero hardcoded `D:\` paths in production Python logic; respects `VAANIFLOW_DATA_DIR`, `%LOCALAPPDATA%\VaaniFlow` on Windows, macOS Application Support, and Linux XDG.

*Measurements requiring interactive GUI/microphone launch (combined WebView2 + Tauri + Python idle/recording RAM, widget appearance ms, shortcut-to-widget ms) remain `NOT RUN` and are listed in `PHASE_06_MANUAL_TEST_CHECKLIST.md`.*
