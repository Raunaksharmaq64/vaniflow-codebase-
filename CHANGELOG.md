# Changelog

All notable changes to VaaniFlow are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.7.7] - 2026-12-30 (Phase 7.7 — Baseline, Accuracy/Thread Sweeps, Security Audit & 50-Job Stress Test)

### Verified & Audited
- Confirmed `cpu_threads=4` and `balanced` (`beam=3`) are optimal on AMD Ryzen 5 7520U (`4C/8T`): `small` `3439.5 ms` (`RTF=0.485`), `hinglish-swift` `1183.9 ms` (`RTF=0.167`), synthetic 10-fixture `avg_WER=7.41%` / `avg_CER=5.61%` (`0.00%` on 6/9 speech fixtures, `0` silence hallucinations).
- Evaluated and reverted a NumPy `.tolist()` edit in `backend/app/audio/enhancement.py` after benchmarking `185.9 ms` vs `133.9 ms` baseline on 30s audio (no regression kept).
- Completed 50-job real non-silent stress test with `40` model switches (`small` ↔ `hinglish-swift`): **`0` failures**, `5/5` silence clean (`157.4s`, EN median `3577.3 ms`, HI median `1118.1 ms`).
- Security & privacy audit: `npm audit --omit=dev --audit-level=moderate` → `0` vulnerabilities, `PYTORCH_INSTALLED=False`, zero external font/CDN URLs, Live Mode disabled (`404`).
- Preserved verified Phase 7.6.2 rollback installers untouched under `dist/releases/v0.1.0/`.
- Added `PHASE_07_7_FINAL_OPTIMIZATION_REPORT.md`, `PHASE_07_7_BEFORE_AFTER_BENCHMARK.md`, `PHASE_07_7_HUMAN_SPEECH_EVALUATION.md`, and `PHASE_07_7_FINAL_ACCEPTANCE_CHECKLIST.md`.

## [0.7.6.2] - 2026-12-30 (Phase 7.6.2 — Installed Transcription Runtime Fix)

### Fixed
- **P0 Bundled Model Load Failure:** Stripped Windows extended-length verbatim path prefixes (`\\?\` / `\\?\UNC\`) returned by Tauri `resource_dir()` in both Rust (`supervisor.rs`, `lib.rs`) and Python (`paths.py`, `models.py`, `engine.py`). Resolves `RuntimeError: Unable to open file 'model.bin' in model '\\?\C:\...'` in CTranslate2 for both bundled `small` and `hinglish-swift`.
- Improved privacy-safe job failure diagnostics in `backend/app/stt/jobs.py` to distinguish `model_load` vs `decode` stages without logging transcripts, audio, or tokens.

### Verified & Rebuilt
- Added `strip_windows_verbatim_prefix` Rust unit test and `test_normalize_local_path_strips_windows_verbatim_prefix` Python test (**77/77 verified**: Backend `45/45`, Rust `10/10`, Frontend `22/22`).
- Rebuilt PyInstaller backend (`D:\DevCache\pyinstaller-dist-762`) and both unsigned NSIS installers (`Lite`: `78.93 MiB`, `Offline`: `552.66 MiB`), archived Phase 7.6.1 builds to `previous/`, regenerated `SHA256SUMS.txt`.
- Verified real transcription on the installed Offline Edition (`INSTALL_EXIT=0`, no dev env): `small` (`en`) `completed` (`proc_ms=4243.1`, `rtf=0.598`), `hinglish-swift` (`hi-en`) `completed` (`proc_ms=1232.6`, `rtf=0.174`), stale `D:\VaaniFlowData` token → `401`, `/api/v1/live/sessions` → `404`.

## [0.7.6.1] - 2026-12-30 (Phase 7.6.1 — Installed Authentication & Bundled Model Discovery Fix)

### Fixed
- **P0 Auth Mismatch:** Unified native data-directory resolution in `desktop/src-tauri/src/supervisor.rs` (`VAANIFLOW_DATA_DIR` override → `%LOCALAPPDATA%\VaaniFlow`; removed implicit `D:\VaaniFlowData` fallback in `read_local_session_token()`). `maybe_spawn_sidecar()` now passes `VAANIFLOW_DATA_DIR`, `--data-dir`, `VAANIFLOW_ENV=production`, `VAANIFLOW_BUNDLED_MODELS_DIR`, and `--bundled-models-dir` explicitly.
- **P0 Bundled Offline Models:** Added optional read-only `bundled_models_dir` fallback to `backend/app/stt/models.py` (`ModelManager`) and wired it in `config.py`, `main.py`, and `sidecar_main.py` so Complete Offline Edition exposes `small` and `hinglish-swift` immediately without duplication or D-drive dependency.
- Made `session.token` writes atomic (`os.replace()`), disabled `.env` loading when frozen, added bounded startup auth retries in `desktop/src/App.tsx` (with single token re-read on `401`), and aligned `scripts/dev.ps1` with `$env:VAANIFLOW_DATA_DIR`.

### Verified & Rebuilt
- Added `backend/tests/test_phase761_auth_and_models.py` (+3 tests) and `supervisor::tests` (+3 tests).
- Fresh suites (**75/75 passed**): Backend `44/44` (`ruff` `0`), Frontend `22/22` (`tsc`/`eslint`/`vite build` `0`), Rust `9/9` (`fmt`/`check`/`clippy` `0`).
- Rebuilt standalone PyInstaller sidecar (`D:\DevCache\pyinstaller-dist-761`) and both unsigned NSIS installers (`Lite`: `78.94 MiB`, `Offline`: `552.64 MiB`), archived previous installers under `dist/releases/v0.1.0/previous/`, regenerated `SHA256SUMS.txt`.
- Verified silent install and direct launch of installed Offline Edition: auto-spawned sidecar, `TOKEN_REFRESHED=True`, `installed_models=base,small,hinglish-swift`, stale `D:\VaaniFlowData` token → `401`, `/api/v1/live/sessions` → `404`.

## [0.7.6] - 2026-12-30 (Phase 7.6 — Fresh Production Backend & Dual NSIS Installers)

### Built & Verified
- Rebuilt standalone PyInstaller backend sidecar (`vaaniflow-backend.exe`, `12.11 MB`, exit `0`) and verified under minimal `PATH = C:\Windows\System32;C:\Windows` (`startup_ms=2262`, `db_connected=True`, `schema=0003_phase4_personalization`, disabled Live `/api/v1/live/sessions` → `404`, idle RSS `86.9 MB`).
- Archived prior v0.1.0 installers into `dist/releases/v0.1.0/previous/`.
- Built fresh unsigned internal beta NSIS installers:
  - `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` (`78.94 MB`, exit `0`)
  - `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` (`552.77 MB`, bundling `small` + `hinglish-swift`, exit `0`)
- Regenerated `dist/releases/v0.1.0/SHA256SUMS.txt` and added `PHASE_07_6_FINAL_CLOSURE_REPORT.md` and `PHASE_07_6_INSTALLATION_ACCEPTANCE_CHECKLIST.md`.

## [0.7.5] - 2026-12-30 (Phase 7.5 — Offline Accuracy Focus, Live Mode Deactivation & Security Audit)

### Changed & Verified
- Non-destructively deactivated Live Mode behind centralized feature flags (`APP_CONFIG.liveTypingEnabled = false` in `desktop/src/app/config.ts`, `Settings.live_typing_enabled = False` in `backend/app/core/config.py` returning `404` on `/api/v1/live/*`). Deferred Live Mode source files & tests preserved intact.
- Removed `Accuracy | Live` toggle from Home; complete-utterance Accuracy Mode (`en → small`, `hi-en → hinglish-swift`, `hi → small`) is now the single release workflow across Home, global shortcuts, and floating widget.
- Added `test_live_session_api_disabled_by_default` in `backend/tests/test_live_typing.py`.
- Verified security & cleanliness: `npm audit --omit=dev --audit-level=moderate` → **`0` vulnerabilities**, `PYTORCH_INSTALLED = False`.
- Fresh full-stack regressions (**69/69 passed, 0 errors, 0 warnings**): Backend `41/41` (`ruff` `0`), Frontend `22/22` (`tsc` `0`, `eslint` `0/0`, `vite build` `12.29s`), Rust `6/6` (`fmt`/`check`/`clippy` `0/0`).

## [0.7.4.5] - 2026-12-30 (Phase 7.4.5 — Pause-Aware Phrase Segmentation for Live Typing)

### Changed & Fixed
- Replaced fixed-window mid-word slicing (`4.5s / 0.75s`) in `desktop/src/audio/liveAudioBuffer.ts` and `useLiveVoiceRecorder.ts` with **natural pause-aware phrase segmentation** (`minSpeechSeconds=2.0`, `pauseSeconds=0.55`, `maxSegmentSeconds=10.0`, **zero overlap on clean natural pauses** and final flush).
- Preserved verified Accuracy Mode baseline (`en`: `6.67%` WER, `hi-en`: `5.88%` WER) and deterministic language → model routing untouched.
- Updated `LiveTyping.test.tsx` and `ModelRouting.test.ts` to verify zero-overlap pause boundaries and silence suppression.
- Fresh Frontend regression: `tsc` `0` / `eslint` `0/0` / `vitest` `22/22` / `vite build` `0` (`6.38s`).

## [0.7.4.4] - 2026-12-30 (Phase 7.4.4 — Deterministic Language-to-Model Routing Fix)

### Fixed & Verified
- Added `desktop/src/services/modelRouting.ts` and wired it into `desktop/src/App.tsx` so switching language deterministically routes `en` → `small`, `hi-en` → **`hinglish-swift`**, and `hi` → `small` (fixing `localStorage` model mismatch that caused English translation on Hinglish and phonetic garbling on English).
- Added `desktop/tests/ModelRouting.test.ts` verifying routing, fallbacks, caller-buffer immutability, and exact `LiveAudioBuffer` sample counts across `16 / 44.1 / 48 kHz`.
- Verified real `model × language` differential matrix on `en_tech_zira.wav` and fresh Frontend regression (`tsc` `0`, `eslint` `0/0`, `vitest` `22/22`, `vite build` `6.57s`).

## [0.7.4.3] - 2026-12-30 (Phase 7.4.3 — Live Typing Accuracy Recovery & Hallucination Guard)

### Fixed & Added
- Added `backend/app/stt/script_guard.py` detecting unexpected non-target scripts (Arabic/Urdu, Cyrillic, Hebrew, Thai, CJK, Hangul) in `en`/`hi-en`/`hi` modes.
- Wired single safe retry into `FasterWhisperEngine.transcribe()` (`backend/app/stt/engine.py`), dropping forced `whisper_lang="hi"` on `hi-en` when unexpected script triggers.
- Added `enhance_audio()` parity and `withheld_from_insertion` guard to `submit_live_segment` (`backend/app/api/v1.py`) so tainted hallucinations are never typed into external apps.
- Increased Live Typing defaults from `3.0s / 0.5s` to `4.5s / 0.75s` overlap (`liveAudioBuffer.ts`, `useLiveVoiceRecorder.ts`).
- Added 3 focused tests in `backend/tests/test_script_guard.py` (unexpected-script blocking + `16/44.1/48 kHz` 3.0s duration preservation).
- Fresh regression: Backend `ruff` `0` / `pytest` `40/40`, Frontend `tsc` `0` / `eslint` `0/0` / `vitest` `19/19` / `vite build` `0` (`9.36s`).

## [0.7.4.2] - 2026-12-30 (Phase 7.4.2 — Live Typing Runtime Fixes & Multi-Segment Verification)

### Fixed & Verified
- Fixed `LiveAudioBuffer.setSampleRate()` in `desktop/src/audio/liveAudioBuffer.ts` to recompute `segmentSamples`, `overlapSamples`, and `maxBufferedSamples` when laptop mics run at `44.1/48 kHz`.
- Updated `onCommitDelta` in `desktop/src/App.tsx` to surface native insertion rejection messages (`!outcome.inserted`) to the floating widget and `console.warn` instead of swallowing them silently.
- Extended `vaaniflow://widget-state` forwarding in `desktop/src/App.tsx` to cover `liveRecorder.status` (`RECORDING`, `FINALIZING`, `ERROR`).
- Verified real **multi-segment** (`is_final=false` intermediates) streaming inference with zero mocks on both `small` (**3/3 deltas**, `first_text_ms=6392.7 ms` incl. cold load) and `hinglish-swift` (**3/3 deltas**, `first_text_ms=1619.5 ms` incl. cold load).
- Fresh Frontend regression: `tsc` `0` / `eslint` `0/0` / `vitest` `19/19` / `vite build` `0` (`7.06s`).

## [0.7.4.1] - 2026-12-30 (Phase 7.4.1 — End-to-End Live Typing Integration)

### Added & Fixed
- Implemented complete end-to-end offline Live Typing loop: `desktop/src/audio/liveAudioBuffer.ts`, `captureAdapter.ts` (`onChunk`), `apiClient.ts` (all 5 `/api/v1/live/sessions*` methods), `desktop/src/hooks/useLiveVoiceRecorder.ts`, and `App.tsx` / `DashboardPage.tsx` wiring (progressive native `insert_transcript_text` while recording continues, throttled widget RMS, dedupe via `committedSeqsRef`, final flush on Stop, immediate Cancel cleanup).
- Fixed real `TypeError` bug in `backend/app/api/v1.py` (`submit_live_segment` passing `profile_id=` instead of `profile=get_inference_profile(...)`), verified via real `hinglish-swift` WAV inference (`RTF 0.43`).
- Strengthened `verify_vaaniflow_backend()` in `desktop/src-tauri/src/lib.rs` to verify authenticated `/api/v1/system/status` with local session token when present.
- Added `desktop/tests/LiveTyping.test.tsx` (`3` integration tests covering segment emission before Stop, silence skipping, overlap retention, duplicate guard, final flush, and cancel).
- Verified: Backend `37/37` (`ruff` `0`), Frontend `19/19` (`tsc` `0`, `eslint` `0/0`, `vite build` `8.50s`), Rust `6/6` (`fmt`/`check`/`clippy` `0/0`).

## [0.7.4] - 2026-12-30 (Phase 7.4 — Live Typing Foundation, Supervision Hardening & Closure)

### Added & Hardened
- Offline Live Typing session manager and overlap reconciler (`backend/app/stt/live_session.py`): bounded session registry (`max_sessions=32`), monotonic `seq` & `sample_offset` enforcement, cancellation guards, and `reconcile_overlap()` preserving legitimate repetitions (`"very very good"`, `"no no no"`).
- Authenticated `/api/v1/live/sessions*` routes in `backend/app/api/v1.py` (`POST /sessions`, `GET /sessions/{id}`, `POST /sessions/{id}/segments`, `POST /sessions/{id}/finalize`, `POST /sessions/{id}/cancel`).
- Added 5 new Phase 7.4 backend tests (`backend/tests/test_live_typing.py`).
- Added clean segmented **Accuracy | Live** dictation mode toggle on Home (`DashboardPage.tsx`, `App.tsx`, `types/api.ts`), keeping `Accuracy` as default.
- Hardened native backend supervision in `desktop/src-tauri/src/lib.rs` with `verify_vaaniflow_backend()` so arbitrary services on port `8765` are never trusted or terminated.
- Added `LIVE_TYPING_ARCHITECTURE.md`, `STREAMING_SESSION_PROTOCOL.md`, `PHASE_07_4_MANUAL_ACCEPTANCE_CHECKLIST.md`, and `PHASE_07_4_FINAL_CLOSURE_REPORT.md`.
- Verified all fresh regression suites: Backend `ruff` `0` / `pytest` `37/37` (`42.05s`), Frontend `tsc` `0` / `eslint` `0/0` / `vitest` `16/16` / `vite build` `0` (`12.02s`), Rust `fmt` `0` / `check` `0` / `clippy` `0/0` / `test` `6/6`.

## [0.7.3.1] - 2026-12-30 (Phase 7.3.1 — Native Widget Animation Bug Fix)

### Fixed
- Lowered `SILENCE_THRESHOLD` from `0.015` to `0.004` and added perceptual curve `normalizeSpeechAmplitude` in `desktop/src/audio/amplitudeSmoothing.ts` so quiet/normal unboosted laptop mic speech produces clearly visible waveform motion.
- Stopped `prefers-reduced-motion` from freezing the widget after 1 blank frame in `desktop/src/WidgetApp.tsx` (now runs a calm `10 Hz` live amplitude meter).
- Added HiDPI `devicePixelRatio` Canvas scaling (`104×24px` CSS, DPR capped at `2`) and raised resting bar floor to `0.16` so all 28 bars remain crisp on 125%–150% Windows DPI.
- Switched RMS IPC emission in `desktop/src/App.tsx` to targeted `emitTo('widget', 'vaaniflow://widget-amplitude', ...)` and added `disposed` cleanup guard on async listener registration in `WidgetApp.tsx`.
- Added unit tests for quiet/normal/loud perceptual scaling in `desktop/tests/Phase73Polish.test.tsx`.
- Verified: Frontend `tsc` `0` / `eslint` `0/0` / `vitest` `16/16` / `vite build` `0` (`9.36s`), Rust `cargo build -j 2` `0` / `cargo test --lib -j 2` `6/6`.

## [0.7.3] - 2026-12-30 (Phase 7.3 — Product Polish, Audio-Reactive Widget & Legal Experience)

### Added & Refined
- Audio-reactive 28-bar Canvas 2D floating widget (`desktop/src/audio/amplitudeSmoothing.ts`, `WidgetApp.tsx`, `App.tsx`) receiving throttled ~25 Hz scalar RMS events (`vaaniflow://widget-amplitude`), silence gate, fast attack / smooth release, reduced-motion support, and immediate loop suspension when idle.
- Upgraded `AboutPage.tsx` with **Raunak Sharma** profile (`RS` monogram), verified live links (`https://raunaksharmaq64.github.io/portfolieo/`, `https://github.com/raunaksharmaq64` — HTTP 200), and strictly allowlisted `open_external_url` Tauri command (`lib.rs`).
- Added offline bundled legal documents & viewer (`LegalDocumentModal.tsx`, `legalDocuments.ts`, `docs/legal/PRIVACY_POLICY.md`, `TERMS_AND_CONDITIONS.md`, `DATA_AND_SECURITY.md`) and `docs/design/WIDGET_ANIMATION_ARCHITECTURE.md`.
- Verified `backend/sidecar_main.py` already mitigates Uvicorn `NoneType.isatty()` via `_ensure_streams()` and `log_config=None`.
- Added 5 new Vitest tests (`desktop/tests/Phase73Polish.test.tsx`).
- Verified all suites pass: Backend `ruff` `0` / `pytest` `32/32`, Frontend `tsc` `0` / `eslint` `0/0` / `vitest` `16/16` / `vite build` `0` (`10.97s`), Rust `fmt` `0` / `check` `0` / `clippy` `0/0` / `test` `6/6`.

## [0.7.2] - 2026-12-30 (Phase 7.2 — Premium UI/UX Redesign & Product Simplification)

### Changed
- Simplified primary navigation to 4 items (`Home`, `History`, `Settings`, `About`) in `desktop/src/layouts/AppLayout.tsx`, with discreet `Made by Raunak Sharma` footer attribution.
- Updated semantic color tokens in `desktop/src/styles/index.css` to the Phase 7.2 dark & light solid palettes and set `Geist Sans` as the primary UI font.
- Streamlined `DashboardPage.tsx` into a calm, 5-second voice typing Home screen (removing developer dropdowns/diagnostics from ordinary usage).
- Preserved `Personal Dictionary`, `Writing Modes`, and `System Health & Diagnostics` behind progressive disclosure links in `SettingsPage.tsx`.
- Added `AboutPage.tsx` with product summary, version metadata, platform/privacy info, open-source acknowledgements, and **Raunak Sharma** creator attribution.
- Refined native floating capsule (`WidgetApp.tsx`, `tauri.conf.json`) to `340×56px` with compact waveform bars.
- Added design docs (`VAANIFLOW_DESIGN_SYSTEM.md`, `VAANIFLOW_INFORMATION_ARCHITECTURE.md`, `VAANIFLOW_MOTION_GUIDELINES.md`) and Phase 7.2 reports (`PHASE_07_2_UI_UX_REDESIGN_REPORT.md`, `PHASE_07_2_VISUAL_VERIFICATION_REPORT.md`, `PHASE_07_2_PERFORMANCE_COMPARISON.md`).
- Verified all automated suites pass: Backend `ruff` `0` / `pytest` `32/32`, Frontend `tsc` `0` / `eslint` `0/0` / `vitest` `11/11` / `vite build` `0` (`8.25s`), Rust `fmt` `0` / `check` `0` / `clippy` `0/0` / `test` `6/6`.

## [0.7.1] - 2026-12-30 (Phase 7.1 — Standalone PyInstaller Backend & Actual Windows NSIS Installers)

### Added & Built
- Built isolated CPU-only PyInstaller `6.22.3` `onedir` standalone backend (`backend/sidecar_main.py`, `backend/vaaniflow-backend.spec`, `282.8 MB`, PyTorch-free).
- Fixed frozen `console=False` `None` `stdout`/`stderr` handling in `sidecar_main.py` and frozen `sys._MEIPASS / "migrations"` resolution in `backend/app/database/migrations.py`.
- Verified standalone `vaaniflow-backend.exe` under stripped `PATH` (`C:\Windows\System32;C:\Windows`): `/health` OK, SQLite migrations OK, real offline inference OK (`hinglish-swift` `1314.5 ms`, `small` `3627.4 ms`).
- Wired automatic owned-backend sidecar spawning (`CREATE_NO_WINDOW`) and clean shutdown (`terminate_owned_sidecar`) into `desktop/src-tauri/src/lib.rs` (Rust unit tests 6/6, Clippy 0 warnings).
- Built **actual unsigned Windows x64 NSIS installers**:
  - `dist/releases/v0.1.0/VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` (`78.93 MB`, SHA-256 `ba891bd1cb44b1686ec15700b2f22d30ef509bb86b3cf7a16faf4095bd7581c9`).
  - `dist/releases/v0.1.0/VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` (`552.73 MB`, SHA-256 `8178aa2337f83b036b0513af19f969eb5077f45ee1f1102204b4805cd5d1bbfc`).
- Updated `RELEASE_MANIFEST.json`, `SHA256SUMS.txt` (8 entries), `PHASE_07_1_INSTALLER_BUILD_REPORT.md`, and `PHASE_07_FINAL_CLOSURE_REPORT.md` (55 gates: 29 PASS, 6 BLOCKED, 20 NOT RUN, 0 FAIL).
- Cleaned disposable staged resources & PyInstaller work caches while preserving `D:\VaaniFlowData\models`, `backend/.venv`, and both release installers.

## [0.7.0] - 2026-12-30 (Phase 7 — Packaging Architecture & Release Preparation)

### Added
- Tauri v2 dual-edition NSIS configs (`desktop/src-tauri/tauri.lite.conf.json` and `tauri.offline.conf.json`, per-user `currentUser` install mode).
- Reproducible release scripts under `scripts/release/`: `preflight.ps1`, `prepare_manifests.py`, `build-lite.ps1`, `build-offline.ps1`.
- Real SHA-256 `MODEL_MANIFEST.json`, `SBOM.json`, `RELEASE_MANIFEST.json`, `THIRD_PARTY_NOTICES.txt`, `LICENSES/`, `INSTALLATION_GUIDE.md`, and `SHA256SUMS.txt` under `dist/releases/v0.1.0/`.
- Phase 7 documentation: `docs/reports/PHASE_07_PACKAGING_ARCHITECTURE.md` and `docs/reports/PHASE_07_FINAL_CLOSURE_REPORT.md` (55 acceptance gates: 21 PASS, 12 BLOCKED, 22 NOT RUN, 0 FAIL).

### Blocked
- Actual `.exe` installer generation awaits user approval to install `PyInstaller` for the standalone backend sidecar.
- Clean disconnected Windows VM testing, trusted code signing certificate, and official remote `hinglish-swift` HTTPS download endpoint remain `BLOCKED`.

## [0.6.0] - 2026-12-30 (Phase 6 — Production Stability, Performance, Security & Optimization)

### Changed & Hardened
- Added `media-src 'self' blob:` to Tauri CSP (`desktop/src-tauri/tauri.conf.json`) so in-memory local audio diagnostic playback works in strict native builds without relaxing external origins.
- Added bounded terminal-job eviction (`max_tracked_jobs=100`, `_prune_completed_jobs_locked()`) in `backend/app/stt/jobs.py` to prevent unbounded memory growth over long uptime.
- Verified portable storage paths (`backend/app/core/paths.py`), zero PyTorch in production (`PYTORCH_INSTALLED = False`), and `0` production npm vulnerabilities (`npm audit --omit=dev`).
- Executed automated stress checks: 50 consecutive silence jobs (`tracked=20` cap), 20 rapid submit/cancel sequences (`16` handled, `4` safely backpressured), and 10 model switch cycles (`tiny`, `base`, `hinglish-swift`).
- Added full Phase 6 report suite (`PHASE_06_BASELINE_AUDIT.md`, `PHASE_06_PERFORMANCE_REPORT.md`, `PHASE_06_STABILITY_REPORT.md`, `PHASE_06_SECURITY_AUDIT.md`, `PHASE_06_DEPENDENCY_INVENTORY.md`, `PHASE_06_ACCURACY_BENCHMARK.md`, `PHASE_06_COMPATIBILITY_MATRIX.md`, `PHASE_06_INSTALLER_READINESS.md`, `PHASE_06_FINAL_CLOSURE_REPORT.md`, and `PHASE_06_MANUAL_TEST_CHECKLIST.md`).

### Earlier Accuracy Recovery & Specialized Model Work (Pre-Phase 6)
- Fixed missing `await context.resume()` and disabled WebRTC double-processing in `desktop/src/audio/captureAdapter.ts`; replaced naive linear resampling with a 63-tap Hanning-windowed sinc FIR low-pass filter (`np.sinc`) in `backend/app/audio/processing.py`.
- Removed hardcoded personal `initial_prompt` from `backend/app/stt/engine.py`; added `raw_diagnostic` bypass mode and in-memory local audio playback on `DashboardPage.tsx`.
- Added Faster Whisper `1.2.1` anti-repetition decoder guards (`temperature=(0.0,)`, `condition_on_previous_text=False`, `repetition_penalty=1.12–1.20`, `no_repeat_ngram_size=3`), conservative `detect_repetition_loop()`, single safe retry, and explicit UI warning banner.
- Converted official `Oriserve/Whisper-Hindi2Hinglish-Swift` (`apache-2.0`) to CTranslate2 INT8 (`77.7 MB`, `D:\VaaniFlowData\models\hinglish-swift`) in a temporary CPU-only venv on `D:`, verified offline (`265.9 ms` cold load, `288.9 MB` peak RSS, native Roman Hinglish), integrated with transliteration bypass, and removed all temporary conversion artifacts.

## [0.4.0] - 2026-12-30 (Phase 4 — Offline Speech Intelligence, Refinement & Personalization)

### Added
- Inference profile system (`backend/app/stt/profiles.py`): `fast` (`beam_size=1`), `balanced` (`beam_size=3`, default), and `accuracy` (`beam_size=5`), wired into `FasterWhisperEngine.transcribe()` and `POST /api/v1/stt/transcribe`.
- Conservative offline audio enhancement (`backend/app/audio/enhancement.py`): DC offset removal and bounded gentle peak normalization (`0.72` target peak, max gain `4.0`, skips silent/clipping audio).
- Enhanced Hinglish transliteration (`backend/app/audio/transliterate.py`) with common Hindustani and developer vocabulary mappings (`FastAPI`, `PostgreSQL`, `full stack`, `voice typing`, `website`, `application`, `offline`, etc.).
- Provider-independent deterministic local refinement pipeline (`backend/app/refinement/pipeline.py`) with boundary-aware `DictionaryCorrectionProvider`, `DeterministicRefinementProvider`, and 5 modes (`raw`, `clean`, `smart`, `professional`, `developer`).
- SQLite migration `0003_phase4_personalization.sql`, `DictionaryRepository` (`backend/app/repositories/dictionary_repo.py`), and `CorrectionsRepository` (`backend/app/repositories/corrections_repo.py`) with CRUD, search, duplicate guard, priority ordering, enable/disable toggle, JSON import/export, and app writing-mode mappings.
- FastAPI Phase 4 routes: `/api/v1/stt/profiles`, `/api/v1/refinement/modes`, `/api/v1/refinement/preview`, `/api/v1/dictionary*`, `/api/v1/corrections*`, `/api/v1/app-modes*`.
- Upgraded frontend `DictionaryPage.tsx` (SQLite dictionary + correction rules + JSON import/export), `ModesPage.tsx` (active mode selection + live refinement comparison preview), and `DashboardPage.tsx` (Inference Profile and Writing Mode selectors).
- Added permanent Accuracy, Offline Inference & Performance Engineering rules to `AGENTS.md` and `docs/reports/PHASE_04_FINAL_CLOSURE_REPORT.md`.

### Verified
- Backend: `ruff check app tests` (`0` errors), `pytest -v` (`28/28` passed).
- Frontend: `tsc --noEmit` (`0` errors), `eslint src tests` (`0` errors), `vitest run` (`11/11` passed), `vite build` (`9.48s`).
- Rust: `cargo test --lib -j 2` (`6/6` passed), `cargo clippy --all-targets -j 2` (`0` errors, `0` warnings), `cargo fmt --check` exit `1` (formatting diffs only).
- Downloaded authorized Whisper `tiny` (`74.6 MB`) and `small` (`463.7 MB`) INT8 models sequentially to `D:\VaaniFlowData\models` (`HF_HOME=D:\DevCache\hf`), reusing existing `base` (`141.0 MB`).
- Added reproducible offline benchmark harness (`scripts/benchmark_phase4.py`), `docs/reports/PHASE_04_ACCURACY_BENCHMARK.md`, and `docs/reports/PHASE_04_PERFORMANCE_REPORT.md`.
- Measured real CPU INT8 accuracy & isolated Win32 RSS: `small` + `balanced` + `enhance=True` achieved `8.89%` WER (`0.0%` on technical sentences), `5.38%` CER, `RTF 0.468`, `0` silence hallucinations, and `691.7 MB` peak RSS (vs `base` `14.82%` WER / `315.4 MB` and `tiny` `14.18%` WER / `227.5 MB`).

## [0.3.0] - 2026-12-30 (Phase 3 — Native Windows Architecture Scaffold)

### Added
- Modular native Rust architecture under `desktop/src-tauri/src/` with pure domain unit tests: `session.rs` (16-state `SessionCoordinator`), `shortcut.rs` (shortcut validator & reserved combo guard), `target.rs` (foreground window identity & exclusion matcher), `insertion.rs` (insertion strategy & clipboard sequence restoration policy), `widget_pos.rs` (multi-monitor DPI-aware positioning with negative coordinates), and `supervisor.rs` (owned backend process tracker).
- Updated `desktop/src-tauri/src/lib.rs` with scoped IPC commands (`get_native_capabilities`, `get_session_state`, `validate_shortcut_cmd`, `calculate_widget_position_cmd`) and enhanced system tray menu (`Show VaaniFlow`, `Hide to Tray`, `Open Settings`, `Quit VaaniFlow`).
- Frontend typed native bridge (`desktop/src/services/nativeBridge.ts`), immediate shortcut validation in `SettingsPage.tsx`, and honest `Desktop Runtime` indicator in `SystemHealthPage.tsx`.
- Added `docs/architecture/NATIVE_WINDOWS_ARCHITECTURE.md`, `docs/testing/WINDOWS_APPLICATION_COMPATIBILITY_MATRIX.md`, and `docs/reports/PHASE_03_FINAL_CLOSURE_REPORT.md`.

### Completed Native Compilation & Win32 Wiring (Phase 3 Execution)
- Added `tauri-plugin-global-shortcut 2.4.1`, `tauri-plugin-single-instance 2.5.5`, and `windows-sys 0.61.2` (reusing cached `Cargo.lock` version) to `desktop/src-tauri/Cargo.toml`.
- Connected real Win32 foreground window detection (`GetForegroundWindow`, `GetWindowThreadProcessId`, `IsWindow`, `QueryFullProcessImageNameW`) in `src/target.rs` and real Unicode `SendInput` + sequence-number clipboard restoration in `src/insertion.rs`.
- Added dedicated ultra-lightweight floating capsule entry (`desktop/widget.html`, `desktop/src/WidgetApp.tsx`, `widget.js` `2.64 kB` / `1.15 kB` gz) and configured the hidden always-on-top `widget` window in `tauri.conf.json`.
- Fixed `backend/app/core/config.py` to load repo-root `.env` so `VAANIFLOW_DATA_DIR=D:\VaaniFlowData` is always respected regardless of working directory.
- Verified zero-warning native compilation: `cargo check -j 2` (`0` errors, `0` warnings), `cargo test --lib -j 2` (`6 passed`), and `cargo build -j 2` → `D:\DevCache\vaaniflow-target\debug\vaaniflow-desktop.exe` (`13.07 MB`).

### Blocked
- Only interactive live user verification remains (physical microphone recording, Whisper model download to `D:\VaaniFlowData\models`, and external app insertion matrix testing).

## [0.2.0] - 2026-12-30 (Phase 2 — Offline-First Speech Intelligence)

### Added
- Installed lean CPU-only STT runtime in `backend/.venv`: `numpy 2.6.0`, `faster-whisper 1.2.1`, `ctranslate2 4.9.5`, `onnxruntime 1.32.0` (Silero VAD), `av 19.1.0`, `huggingface-hub 2.8.0`, `httpx2 2.18.4` (zero PyTorch bloat; resolved previous upstream Starlette `httpx2` warning).
- Backend audio preprocessing pipeline (`backend/app/audio/processing.py`): WAV/PCM16 decoding, mono downmix, 16 kHz resampling, duration/byte caps, RMS/peak/silence/clipping detection, and deterministic transcript normalization.
- Local Model Manager (`backend/app/stt/models.py`): curated multilingual catalogue (`tiny`, `base`, `small`), path-traversal-proof managed storage (`%LOCALAPPDATA%\VaaniFlow\models`), disk-space checks, background download/cancel jobs, verification, and deletion.
- Strict offline Faster Whisper engine (`backend/app/stt/engine.py`): `local_files_only=True`, `HF_HUB_DISABLE_TELEMETRY=1`, CPU INT8, controlled `cpu_threads=4`, single-model residency, Silero VAD filter, and idle auto-unload.
- Bounded single-worker transcription job manager (`backend/app/stt/jobs.py`): queue cap, `429` backpressure, cancellation preventing stale overwrites, and clean shutdown.
- SQLite migration `0002_phase2_transcripts.sql` and `TranscriptsRepository` (`backend/app/repositories/transcripts_repo.py`) with CRUD, search, language/model filters, pagination, and clear-all.
- Phase 2 FastAPI endpoints: `/api/v1/audio/capabilities`, `/api/v1/stt/models*`, `/api/v1/stt/transcribe`, `/api/v1/stt/jobs/*`, and `/api/v1/transcripts*`.
- Frontend real microphone capture (`desktop/src/audio/captureAdapter.ts`, `wavEncoder.ts`), explicit 13-state `useVoiceRecorder` hook, live Canvas 2D waveform (`LiveWaveform.tsx`), ref-driven audio-reactive `VaaniSculpture3D`, `CompactRecordingWidget.tsx`, interactive Recording Workspace on `DashboardPage`, real SQLite `HistoryPage` (search/filter/copy/export/delete/clear), and **Offline Models** manager in `SettingsPage`.
- Expanded automated tests: Backend Pytest `13` → `21` tests (0 warnings); Frontend Vitest `8/8` tests; added `docs/reports/PHASE_02_FINAL_CLOSURE_REPORT.md`.

## [0.1.0] - 2026-12-30 (Phase 1 — Foundation & Desktop Architecture)

### Added
- Permanent UI/UX & Design Engineering Protocol in `AGENTS.md` and full design documentation suite under `docs/design/` (`DESIGN_SYSTEM.md`, `COLOR_AND_TYPOGRAPHY.md`, `MOTION_GUIDELINES.md`, `DESKTOP_UX_GUIDELINES.md`, `ACCESSIBILITY_GUIDELINES.md`, `COMPONENT_LIBRARY.md`).
- Centralized semantic design token system in `desktop/src/styles/index.css` mapped via Tailwind CSS v4 (`@theme inline`) for dark (`#0C0D10` / `#15171C` / `#1D2026` / `#292C34` / `#7465ED`) and light (`#F5F6F8` / `#FFFFFF` / `#E1E4E9` / `#5948D6`) themes, plus verified WCAG 2.2 AA semantic states (`success`, `warning`, `error`, `info`, `recording`, `processing`, `offline`).
- Locally bundled offline-safe typography: `Geist Sans`, `Inter Variable`, `JetBrains Mono Variable`, and `Noto Sans Devanagari` (zero CDN font requests).
- Reusable UI component library (`desktop/src/components/ui.tsx`): `PageHeader`, `Panel`/`Card`, `Button`, `Badge`, `Kbd`, `InlineAlert`, `EmptyState`, `ToggleSwitch`, and original geometric `BrandMark` SVG (`desktop/src/components/BrandMark.tsx`).
- Purposeful `framer-motion` integration wrapped in `<MotionConfig reducedMotion="user">` with collapsible sidebar, shared-element `layoutId` active navigation indicator, and smooth page transitions.
- Redesigned desktop-native layouts across Dashboard, History, Personal Dictionary, AI Modes, Settings, and System Health pages using hairline-divided solid surfaces and honest Phase 1 states.
- Root governance and documentation: `AGENTS.md`, `README.md`, `SECURITY.md`, `.gitignore`, `.env.example`, and structured docs under `docs/`.
- FastAPI backend (`backend/`) with versioned `/api/v1` routing, Pydantic v2 schemas, environment-based settings, structured logging with secret redaction, restrictive CORS, centralized exception handling, and local session-token authentication (`X-VaaniFlow-Token`).
- Required endpoints: `GET /health`, `GET /api/v1/system/status`, `GET /api/v1/settings`, `PATCH /api/v1/settings`, `GET /api/v1/providers/status`.
- SQLite database foundation in OS app data directory (`%LOCALAPPDATA%\VaaniFlow\vaaniflow.db` on Windows) with WAL mode, foreign keys, busy timeout, and versioned SQL migrations (`0001_initial_schema.sql`) for settings, transcription history, personal dictionary, and usage events.
- Extensible provider interface contracts (`SpeechToTextProvider`, `RefinementProvider`) and honest stub registry for Faster Whisper, Groq Whisper, Sarvam AI, Gemini, and Groq LLM (all reporting unavailable / not implemented in Phase 1 with zero external requests).
- Desktop React + TypeScript (strict) + Vite + Tailwind CSS + Lucide icons application (`desktop/src/`) with dark/light theme support, sidebar navigation, error boundary, backend connectivity indicator, typed API client, and 6 pages (Dashboard, History, Personal Dictionary, AI Modes, Settings, System Health).
- Tauri v2 shell scaffold (`desktop/src-tauri/`) with system tray (show, hide, quit), close-to-tray lifecycle, restrictive capabilities, and strict CSP.
- PowerShell automation scripts: `scripts/doctor.ps1`, `scripts/setup.ps1`, `scripts/dev.ps1`, `scripts/test.ps1`.
- Automated tests: Pytest backend test suite and Vitest + React Testing Library frontend test suite.

### Fixed & Hardened (Phase 1 Final Closure Pass)
- Created missing `scripts/doctor.ps1` and `scripts/setup.ps1` (with `npm ci` reproducibility and concurrent `npm` process collision guard); hardened `scripts/dev.ps1` (`taskkill /T /F` full owned process-tree cleanup) and `scripts/test.ps1` (explicit `PASS`/`FAIL`/`BLOCKED`/`SKIP` reporting + `-Strict`).
- Fixed `backend/app/main.py` to handle `StarletteHTTPException` (consistent `404`/`405` error envelopes) and use `jsonable_encoder` in `422` validation handlers.
- Added whitespace-rejecting `@field_validator("shortcut_hotkey")` in `backend/app/schemas/api.py`.
- Replaced `conn.executescript` in `backend/app/database/migrations.py` with statement execution inside a SQLite `SAVEPOINT` for true atomic DDL+DML rollback on error.
- Generated original VaaniFlow Tauri v2 desktop icons (`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.png`, `icon.ico`) under `desktop/src-tauri/icons/` and wired them in `tauri.conf.json`.
- Fixed responsive clipping of `Shortcut Ctrl+Shift+Space` at `820×560` in `DashboardPage.tsx` (`lg:grid-cols-3`, `min-w-0`, `flex-wrap`), caught by real headless Chrome screenshot QA.
- Saved `framer-motion` and all 4 `@fontsource` packages cleanly in `desktop/package.json` and `desktop/package-lock.json` (`npm ls --depth=0` reports zero extraneous/missing packages).
- Expanded test suites: Backend Pytest `8` → `13` tests; Frontend Vitest `3` → `6` tests.
- Added `docs/reports/PHASE_01_FINAL_CLOSURE_REPORT.md`, `docs/reports/PHASE_01_SECURITY_AUDIT.md`, `docs/reports/PHASE_01_PERFORMANCE_REPORT.md`, `docs/testing/PHASE_01_MANUAL_TEST_CHECKLIST.md`, and dark-mode screenshots under `docs/testing/screenshots/phase-01/`.

### Redesigned (Premium UI, 3D Acoustic Resonator & Performance Engineering)
- Completely redesigned the Dashboard into an asymmetric editorial workspace with an original lazy-loaded Three.js anodized acoustic resonator (`desktop/src/graphics/scenes/VaaniSculpture3D.tsx`), precision radial `InstancedMesh` dial ticks, machined gimbal rings, floating 3-bar `BrandMark` core, and open hairline `Profile`/`Readiness` ledgers.
- Added adaptive graphics quality engine (`desktop/src/graphics/quality/graphicsQuality.ts`) with `auto`, `high`, `balanced`, `low`, and `disabled` tiers, WebGL detection, hysteresis step-down, visibility/offscreen suspension, context loss/restore recovery, explicit GPU disposal, and precision SVG fallback (`VaaniSculptureFallback.tsx`).
- Added route-level code splitting (`React.lazy` + `Suspense`), hover/focus intent-based route prefetching (Save-Data aware), responsive mobile top bar & slide-over navigation drawer, and Rollup `manualChunks` (`vite.config.ts`) isolating `three-vendor` (`133.49 kB` gzip) from the critical app shell (`112.92 kB` gzip total JS, `10.31 kB` gzip CSS).
- Refined dark (`#101114` / `#141519` / `#191B20` / `#202228` / `#2B2D35` / `#7869E6`) and light (`#F5F5F3` / `#ECEDEB` / `#FFFFFF` / `#DDDFE3` / `#5948D6`) tokens and removed repetitive card soup and redundant copy across all 6 pages.
- Expanded Vitest coverage from `6` → `8` tests and added `docs/design/THREEJS_GRAPHICS_ARCHITECTURE.md`, `docs/design/RESPONSIVE_DESIGN_SYSTEM.md`, `docs/architecture/FRONTEND_ARCHITECTURE.md`, `docs/reports/UI_REDESIGN_IMPLEMENTATION_REPORT.md`, and before/after live 3D screenshots under `docs/testing/screenshots/ui-redesign/`.

### Known Limitations
- Native Rust/Tauri v2 compilation could not be executed in the current environment because Rust/Cargo, Microsoft Visual C++ Build Tools, and the Windows SDK are not installed.
- No audio recording, live transcription, AI refinement, global shortcuts, or text injection are implemented (deferred to Phases 2–4).
- Android and iOS clients are architectural requirements only in Phase 1; no mobile dependencies or implementations are included.

### Updated
- Added permanent Cross-Platform Readiness requirements (Windows, Android IME, iOS keyboard extension/microphone constraints, OS-independent core & adapters, mobile-compatible API/provider contracts, sync-ready storage, and consistent privacy/security) to `AGENTS.md`, `docs/architecture/SYSTEM_ARCHITECTURE.md`, and `docs/progress/PROJECT_ROADMAP.md`.
