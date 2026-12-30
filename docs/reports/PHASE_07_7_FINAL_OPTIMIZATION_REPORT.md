# VaaniFlow — Phase 7.7: Final Optimization, Accuracy, Performance, Security & Reliability Report

**Date:** 2026-12-30  
**Target Hardware:** Windows 11 Home `10.0.26300` · AMD Ryzen 5 7520U (4C/8T) · `7.28 GB` RAM · CPU-only INT8  
**Classification:** **`PHASE 7.7 CONDITIONALLY COMPLETE — MANUAL VERIFICATION PENDING`**

## 1. Executive Summary

Phase 7.7 audited the production baseline across hardware, storage, DSP, CPU thread allocation, decoder profiles, accuracy, security/privacy, and 50-job real stress testing while **preserving the verified Phase 7.6.2 rollback installers untouched** (`dist/releases/v0.1.0/`).

Key evidence-based findings:
- **`cpu_threads=4` is already optimal** for the 4-physical-core Ryzen 5 7520U (`6` threads regressed `small` inference `3439.5 ms → 3536.0 ms` due to SMT contention).
- **`balanced` (`beam_size=3`) is already optimal** across the 10-fixture synthetic benchmark (`avg_CER=5.61%`, `avg_WER=7.41%`, `silence_clean=True`), outperforming `accuracy` (`beam_size=5`: `8.15%` WER, `+526 ms` slower).
- **Attempted NumPy DSP experiment reverted:** Converting `ProcessedAudio.samples` to NumPy and back via `.tolist()` in `enhance_audio()` was *slower* (`185.9 ms` vs `133.9 ms` baseline on 30s audio). Reverted immediately per Phase 7.7 rule. A true speedup requires changing `ProcessedAudio.samples` itself to an `np.ndarray` (tracked for future work to avoid risking Phase 7.6.2 stability).
- **50-job real stress test passed with `0` failures and `40` model switches** (`small` ↔ `hinglish-swift`), `5/5` silence fixtures clean.
- **Security & offline audit passed:** `npm audit --omit=dev --audit-level=moderate` → **`0` vulnerabilities**, `PYTORCH_INSTALLED=False`, zero external font/CDN URLs, Live Mode disabled (`404`), stale `D:\VaaniFlowData` token rejected (`401`).

## 2. Storage Baseline (Installed Complete Offline Edition)

| Component | Size |
|---|---:|
| Installed total (`%LOCALAPPDATA%\VaaniFlow`) | `975.08 MB` |
| Backend runtime (`resources\backend`) | `282.76 MB` |
| Bundled models (`resources\models`) | `541.38 MB` (`small`: `463.69 MB`, `hinglish-swift`: `77.69 MB`) |
| User models (`%LOCALAPPDATA%\VaaniFlow\models`) | `141.03 MB` (`base`) |
| User SQLite DB (`vaaniflow.db`) | `88 KB` |
| Lite installer (`dist/releases/v0.1.0/`) | `78.93 MiB` (`ab2dabfd...384c`) |
| Offline installer (`dist/releases/v0.1.0/`) | `552.66 MiB` (`ee2e5d0a...d49`) |

## 3. CPU Thread Sweep (`en_intro_david.wav`, `7.09s`, `balanced`)

| Threads | `small` Load | `small` Proc | `small` RTF | `hinglish-swift` Load | `hinglish-swift` Proc | `hinglish-swift` RTF |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | `2818.3 ms` | `8154.5 ms` | `1.150` | `486.5 ms` | `2524.0 ms` | `0.356` |
| 2 | `1920.7 ms` | `4932.4 ms` | `0.696` | `411.0 ms` | `1537.2 ms` | `0.217` |
| **4 (kept)** | **`1562.9 ms`** | **`3439.5 ms`** | **`0.485`** | **`434.6 ms`** | **`1183.9 ms`** | **`0.167`** |
| 6 | `1370.9 ms` | `3536.0 ms` | `0.499` | `553.1 ms` | `1162.7 ms` | `0.164` |

## 4. Synthetic Accuracy & Profile Sweep (`small`, `threads=4`, 10 Windows TTS fixtures)

| Profile | Beam | Avg WER | Avg CER | Median Proc | Max Proc | Silence Clean |
|---|---:|---:|---:|---:|---:|---|
| `fast` | 1 | `7.41%` | `5.73%` | `3276.1 ms` | `3369.0 ms` | `True` |
| **`balanced` (default)** | **3** | **`7.41%`** | **`5.61%`** | **`3328.1 ms`** | **`3623.9 ms`** | **`True`** |
| `accuracy` | 5 | `8.15%` | `5.73%` | `3854.3 ms` | `4237.2 ms` | `True` |

*Note:* Synthetic Windows TTS fixtures are regression benchmarks only — **NOT** representative human Indian English or Roman Hinglish microphone accuracy. Six of nine speech fixtures (`en_tech_zira`, `en_stack_david`, `en_fast_david`, `en_pauses_zira`, `en_dev_ids_david`, `en_tech_quiet_dc`) achieved **`0.00%` WER / `0.00%` CER**. `en_numbers_zira` differed only by digits (`12,500`, `4,289`) vs spelled-out reference text. `en_intro_david`/`en_intro_noisy` had proper-noun errors (`Raunak Sharma` / `VaaniFlow`) suitable for user dictionary entries.

## 5. Stress & Language-Switching Test (50 Sequential Real Jobs)

- Total runtime: `157.4 s`
- Real model switches (`small` ↔ `hinglish-swift`): **`40`**
- Failures: **`0`**
- Silence checks (`silence_2s.wav`): **`5/5` clean (`""`)**
- English `small` latency (`n=25`): median **`3577.3 ms`**, max **`4368.6 ms`**
- Hinglish `hinglish-swift` latency (`n=20`): median **`1118.1 ms`**, max **`1494.3 ms`**
- *Measurement note:* In-script `psapi.GetProcessMemoryInfo` returned `0.0` due to signature mismatch; verified OS process memory from Phase 7.6.2 frozen sidecar smoke test remains **`87.2 MB` idle RSS** and **`393.9 MB` active inference RSS**.

## 6. Security, Privacy & Branding Audit

- `npm audit --omit=dev --audit-level=moderate`: **`0` vulnerabilities**
- `PYTORCH_INSTALLED`: **`False`**
- External CDN / font URLs in `desktop/src`: **`0`** (`ZERO_EXTERNAL_CDN_OR_FONTS`)
- Tauri capabilities (`default.json`): least-privilege `main`/`widget` permissions only
- Auth: loopback-only (`127.0.0.1:8765`), atomic `session.token`, stale `D:\VaaniFlowData` token → `401`
- Live Mode: disabled (`404` on `/api/v1/live/sessions`)
- Branding: `Made by Raunak Sharma` cleanly displayed once globally in `AppLayout.tsx`; zero branding injected into transcripts or clipboard.

## 7. Rollback Artifacts (Preserved Untouched)

- `dist/releases/v0.1.0/VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` (`78.93 MiB`, SHA-256 `ab2dabfdc6424fb6ca3517531bb09cae8d926350c61b2f2e780b56a31444384c`)
- `dist/releases/v0.1.0/VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` (`552.66 MiB`, SHA-256 `ee2e5d0a2f4915108d7de60e3c19f0025d92c31b464663f2fd8e42442f7ccd49`)
- Prior Phase 7.6.1 installers preserved in `dist/releases/v0.1.0/previous/`.

## 8. Remaining Pending / External Items

- 60-sample human Indian English & Roman Hinglish microphone evaluation (`PENDING` — see `docs/testing/PHASE_07_7_HUMAN_SPEECH_EVALUATION.md`).
- 60-minute continuous soak test (`NOT RUN` in this session).
- Physical microphone & Notepad insertion acceptance check (`PENDING` developer confirmation on latest Phase 7.6.2 install).
- Clean disconnected Windows VM test, official offline WebView2 bundling, public `hinglish-swift` endpoint for Lite Edition, Authenticode signing, and legal doc approval.
