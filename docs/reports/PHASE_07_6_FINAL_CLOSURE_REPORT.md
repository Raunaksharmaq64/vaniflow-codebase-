# VaaniFlow — Phase 7.6 Final Installer Build & Closure Report

**Date:** 2026-12-30  
**Version:** `v0.1.0`  
**Classification:** **`INSTALLERS BUILT — VERIFICATION PENDING`** *(Fresh standalone backend verified under minimal PATH, both Lite and Complete Offline NSIS `.exe` installers built cleanly with real SHA-256 checksums, previous installers archived in `previous/`; clean disconnected VM installation testing, Authenticode signing, offline WebView2 binary bundling, public `hinglish-swift` hosting URL, and 60-sample human WER/CER benchmark remain pending.)*  
**Phase 8 Started:** No

---

## 1. Fresh Release Artifacts (`dist/releases/v0.1.0/`)

| Artifact | Size | SHA-256 | Status |
|---|---:|---|---|
| `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` | **`78.94 MB`** | `e708249052f72b1395961f22e43c318a1164e29fe3c2dbd35416550cbd84b1bb` | **BUILT & CHECKSUMMED** (unsigned) |
| `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` | **`552.77 MB`** | `9bba697c811460e94b0a096338991e152218f0c2acdff35d7dbcb4a3ddfc3f53` | **BUILT & CHECKSUMMED** (unsigned) |
| `SHA256SUMS.txt` | — | Regenerated & verified | **PASS** |
| `MODEL_MANIFEST.json` / `SBOM.json` / `RELEASE_MANIFEST.json` / `THIRD_PARTY_NOTICES.txt` / `INSTALLATION_GUIDE.md` | — | Preserved & checksummed | **PASS** |
| `previous/` | — | Prior v0.1.0 installers archived intact | **PRESERVED** |

*Size delta vs prior builds:* Lite `78.93 → 78.94 MB` (`+0.01 MB`), Offline `552.73 → 552.77 MB` (`+0.04 MB`).

---

## 2. Standalone Frozen Backend Verification (Minimal `PATH`)

Rebuilt from latest Phase 7.5 source via `D:\DevCache\pyinstaller-venv\Scripts\pyinstaller.exe vaaniflow-backend.spec` (`PYINSTALLER_EXIT=0`, `vaaniflow-backend.exe` `12.11 MB`).

Tested with `PATH = C:\Windows\System32;C:\Windows` and an isolated temp `VAANIFLOW_DATA_DIR`:

- **Cold startup (`/health` ready):** **`2262 ms`** (zero console window, zero `NoneType.isatty()` error)
- **Authenticated `/api/v1/system/status`:** **`200 OK`**, `db_connected=True`, `schema=0003_phase4_personalization`, `version=0.1.0`
- **Disabled Live Mode check (`POST /api/v1/live/sessions`):** **`404 Not Found`**
- **Idle RSS (`WorkingSet64`):** **`86.9 MB`**
- **Clean shutdown:** Verified (zero orphan processes).

---

## 3. Summary of Fresh Phase 7.5/7.6 Automated Verification

- **Backend:** `ruff` `0` / `pytest` **41/41 passed**
- **Frontend:** `tsc` `0` / `eslint` **`0/0`** / `vitest` **22/22 passed** / `vite build` `0` (`main` `20.27 kB` gz, `widget` `2.01 kB` gz)
- **Rust:** `cargo fmt --check` `0` / `cargo check` `0` / `cargo clippy -- -D warnings` `0` / `cargo test --lib` **6/6 passed**
- **Release Builds:** PyInstaller `0`, Lite NSIS `0` (`4m 22s`), Offline NSIS `0` (`10m 31s`)
- **Security:** `npm audit --omit=dev --audit-level=moderate` → **`0` vulnerabilities**, `PYTORCH_INSTALLED = False`

---

## 4. Remaining External Blockers (Honest Disclosure)

- **Clean disconnected Windows VM testing:** **`BLOCKED`** (no clean VM available).
- **Offline WebView2 runtime bundling:** **`BLOCKED`** (requires approval to download official Microsoft Evergreen Standalone Installer).
- **Public `hinglish-swift` HTTPS endpoint for Lite Edition:** **`BLOCKED`** (no authorized host yet; local import remains available).
- **Authenticode code signing:** **`BLOCKED`** (unsigned internal beta builds — Windows SmartScreen warning expected).
- **Developer approval of draft legal documents** (`Privacy Policy`, `Terms & Conditions`) & **60-sample human WER/CER benchmark**.
