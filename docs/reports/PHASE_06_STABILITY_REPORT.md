# VaaniFlow — Phase 6 Stability Report

**Date:** 2026-12-30

## Verified Stabilization Fixes

1. **AudioContext suspension on global shortcut** (`desktop/src/audio/captureAdapter.ts`): calls `await context.resume()` and fails loudly if `totalSamples === 0` (eliminates silent 44-byte empty WAV uploads).
2. **Anti-aliased resampling** (`backend/app/audio/processing.py`): 63-tap Hanning-windowed sinc FIR low-pass filter (`np.sinc`) prevents `48 kHz → 16 kHz` aliasing distortion.
3. **Whisper repetition-loop mitigation** (`backend/app/stt/profiles.py`, `backend/app/stt/engine.py`): `condition_on_previous_text=False`, `temperature=(0.0,)`, `repetition_penalty=1.12–1.20`, `no_repeat_ngram_size=3`, high-confidence non-speech segment filtering, conservative `detect_repetition_loop()`, single safe retry, and UI warning banner if repetition persists.
4. **Duplicate insertion prevention** (`desktop/src/App.tsx`): `lastInsertedSessionRef` enforces at most one automatic text insertion per native session ID.
5. **Bounded job history & backpressure** (`backend/app/stt/jobs.py`): `max_queue_size=4` (`429` backpressure) and `max_tracked_jobs=100` terminal-job eviction prevents long-session memory growth.
6. **Single-model residency** (`backend/app/stt/engine.py`): `_unload_locked()` always releases the previous model before loading a new one, protected by `threading.RLock()`.
7. **Target validation & clipboard safety** (`desktop/src-tauri/src/target.rs`, `insertion.rs`): restores foreground focus only when the user clicked our own widget PID; refuses to overwrite newer clipboard content using Win32 `GetClipboardSequenceNumber()`.

## Automated Stress Results

- 50 consecutive jobs (`max_tracked_jobs=20`): **PASS** (`tracked=20`, `529.3 ms`).
- 20 rapid submit/cancel cycles (`max_queue_size=4`): **PASS** (`16` handled, `4` safely backpressured).
- 10 model-switching cycles (`tiny`, `base`, `hinglish-swift`): **PASS** (`4340.3 ms`, zero crash/deadlock).
- Manual OS tests (sleep/resume, Windows lock/unlock, mic unplug, backend crash recovery, extended idle): **`NOT RUN`** (see `PHASE_06_MANUAL_TEST_CHECKLIST.md`).
