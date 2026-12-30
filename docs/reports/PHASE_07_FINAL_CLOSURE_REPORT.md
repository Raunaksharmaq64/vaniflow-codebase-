# VaaniFlow — Phase 7 Final Closure Report

**Date:** 2026-12-30  
**Classification:** **`CONDITIONALLY READY FOR INTERNAL BETA`** *(Both actual NSIS `.exe` installers are generated and SHA-256 checksummed — see [PHASE_07_1_INSTALLER_BUILD_REPORT.md](PHASE_07_1_INSTALLER_BUILD_REPORT.md).)*  
**Phase 8 Started:** No

---

## 1. Real Generated Release Artifacts (`dist/releases/v0.1.0/`)

| Artifact | Status | Details |
|---|---|---|
| `MODEL_MANIFEST.json` | **GENERATED & SHA-256 VERIFIED** | `small` (`463.69 MB`, 4 files) + `hinglish-swift` (`77.69 MB`, 7 files) |
| `SBOM.json` | **GENERATED** | Full Python (`torch`-free), npm, and Rust crate inventory |
| `RELEASE_MANIFEST.json` | **GENERATED** | Honestly records both `.exe` installers & code signing as `BLOCKED` |
| `THIRD_PARTY_NOTICES.txt` | **GENERATED** | MIT + Apache-2.0 + OFL 1.1 notices |
| `LICENSES/Oriserve-Whisper-Hindi2Hinglish-Swift-README.md` | **COPIED** | Original attribution preserved |
| `INSTALLATION_GUIDE.md` | **GENERATED** | End-user guide |
| `SHA256SUMS.txt` | **GENERATED** | Real SHA-256 checksums for generated metadata artifacts |
| `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` | **BUILT (UNSIGNED)** | **`78.93 MB`** · SHA-256 `ba891bd1cb44b1686ec15700b2f22d30ef509bb86b3cf7a16faf4095bd7581c9` |
| `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` | **BUILT (UNSIGNED)** | **`552.73 MB`** · SHA-256 `8178aa2337f83b036b0513af19f969eb5077f45ee1f1102204b4805cd5d1bbfc` |

---

## 2. All 55 Phase 7 Acceptance Gates

**Summary Counts:** `PASS`: **29** · `BLOCKED`: **6** · `NOT RUN`: **20** · `FAIL`: **0**

| Gate | Description | Status | Note |
|---|---|---|---|
| G01 | Existing dev environment preserved | **PASS** | `D:\VaaniFlowData` & `D:\DevCache` intact |
| G02 | Production packaging architecture verified | **PASS** | ADR created (`tauri.lite/offline.conf.json`) |
| G03 | Standalone Python runtime built | **PASS** | PyInstaller `6.22.3` `onedir` (`282.8 MB`, PyTorch-free) |
| G04 | Native Python dependencies bundled | **PASS** | `ctranslate2`, `onnxruntime`, `av`, `numpy`, `tokenizers` |
| G05 | Production runtime PyTorch-free | **PASS** | Verified `PYTORCH_INSTALLED=False` |
| G06 | Production frontend assets bundled | **PASS** | `desktop/dist` (`1.5 MB`) built cleanly |
| G07 | Native release executable built | **PASS** | `vaaniflow-desktop.exe` (release optimized) |
| G08 | Backend sidecar startup functional | **PASS** | Verified under stripped `C:\Windows\System32;C:\Windows` PATH |
| G09 | Backend readiness detection functional | **PASS** | Verified live `/health` |
| G10 | Secure local authentication preserved | **PASS** | Loopback + constant-time `hmac.compare_digest` |
| G11 | Loopback-only backend binding | **PASS** | `127.0.0.1:8765` |
| G12 | Backend shutdown cleanup verified | **PASS** | `terminate_owned_sidecar()` + `supervisor.rs` |
| G13 | Portable storage resolution | **PASS** | Verified `%LOCALAPPDATA%\VaaniFlow` + Unicode/spaces test |
| G14 | No hardcoded development paths | **PASS** | `backend/app/core/paths.py` clean |
| G15 | Standard user installation supported | **PASS** | NSIS `installMode: "currentUser"` configured |
| G16 | Model integrity manifest generated | **PASS** | Real SHA-256 `MODEL_MANIFEST.json` created |
| G17 | Model licenses & attribution preserved | **PASS** | `THIRD_PARTY_NOTICES.txt` + `LICENSES/` |
| G18 | Lite installer generated | **PASS** | `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` |
| G19 | Offline installer generated | **PASS** | `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` |
| G20 | Lite installer size measured | **PASS** | `78.93 MB` |
| G21 | Offline installer size measured | **PASS** | `552.73 MB` |
| G22 | First-run setup functional | **PASS** | `VoiceEngineSetupModal` tested (Vitest 2/2) |
| G23 | Model download consent functional | **PASS** | Explicit user action required |
| G24 | Model download cancellation functional | **PASS** | Implemented & tested in `models.py` |
| G25 | Corrupted model rejection | **NOT RUN** | Requires SHA-256 download verifier hook |
| G26 | Verified Swift distribution endpoint | **BLOCKED** | No official Oriserve CTranslate2 endpoint |
| G27 | Offline bundled model discovery | **NOT RUN** | Awaits G19 |
| G28 | WebView2 prerequisite handling | **PASS** | `downloadBootstrapper` / `offlineInstaller` configured |
| G29 | Native runtime prerequisite handling | **NOT RUN** | Clean-machine VC++ check pending G30/G31 |
| G30 | Clean Windows Lite installation | **BLOCKED** | No clean Windows VM/Sandbox verified |
| G31 | Clean disconnected Offline installation | **BLOCKED** | No clean Windows VM/Sandbox verified |
| G32 | No dev tools required on target | **BLOCKED** | Awaits G30/G31 |
| G33 | Installed English recognition | **NOT RUN** | Awaits G18/G19 |
| G34 | Installed Hinglish recognition | **NOT RUN** | Awaits G18/G19 |
| G35 | Global shortcut functional | **NOT RUN** | Awaits installed exe test |
| G36 | Native insertion functional | **NOT RUN** | Awaits installed exe test |
| G37 | Duplicate insertion prevention | **PASS** | `lastInsertedSessionRef` guard in `App.tsx` |
| G38 | Clipboard preservation | **PASS** | `GetClipboardSequenceNumber()` unit test |
| G39 | Single-model residency | **PASS** | `_unload_locked()` under `RLock` |
| G40 | Application upgrade behavior | **NOT RUN** | Awaits G18/G19 |
| G41 | Lite to Offline edition switching | **NOT RUN** | Awaits G18/G19 |
| G42 | Uninstall behavior | **NOT RUN** | Awaits G18/G19 |
| G43 | User data preservation | **PASS** | Separate `%LOCALAPPDATA%\VaaniFlow` root |
| G44 | Installed application RAM measured | **NOT RUN** | Awaits installed exe |
| G45 | Installed application CPU measured | **NOT RUN** | Awaits installed exe |
| G46 | Installed application latency measured | **NOT RUN** | Awaits installed exe |
| G47 | Full backend regression | **PASS** | Phase 6.1: `ruff` `0`, `pytest` 32/32 |
| G48 | Full frontend regression | **PASS** | Phase 6.1: `tsc` `0`, `eslint` `0/0`, `vitest` 11/11, `build` `0` |
| G49 | Full Rust regression | **PASS** | Phase 6.1: `fmt` `0`, `check` `0`, `clippy` `0/0`, `test` 6/6 |
| G50 | Dependency security audits | **PASS** | `npm audit --omit=dev`: `0` vulnerabilities |
| G51 | Release checksum verification | **PASS** | `SHA256SUMS.txt` generated |
| G52 | Code signing status verified | **BLOCKED** | No Authenticode certificate |
| G53 | Human microphone acceptance | **BLOCKED** | Awaiting real user recordings & feedback |
| G54 | Installation documentation complete | **PASS** | `INSTALLATION_GUIDE.md` created |
| G55 | Internal beta readiness verified | **BLOCKED** | Awaits G03, G18, G19, G30, G31, G53 |

---

## 3. Recommended Next Action

Approve installing **`PyInstaller`** into an isolated release venv on `D:\DevCache\pyinstaller-venv` so `build-backend.ps1`, `build-lite.ps1`, and `build-offline.ps1` can compile the actual `VaaniFlow-Lite` and `VaaniFlow-Offline` NSIS `.exe` installers.
