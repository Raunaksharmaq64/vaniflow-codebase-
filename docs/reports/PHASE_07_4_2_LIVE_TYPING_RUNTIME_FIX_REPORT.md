# VaaniFlow — Phase 7.4.2 Live Typing Runtime Fix Report

**Date:** 2026-12-30  
**Status:** **Root Causes Fixed & Real Multi-Segment Streaming Inference Verified (Small + Hinglish Swift, Zero Mocks) — Live Physical Microphone Notepad Test Awaits User Confirmation**  
**Phase 8 Started:** No

---

## 1. Confirmed Runtime Root Causes Fixed

1. **`LiveAudioBuffer.setSampleRate()` did not recompute segment/overlap sample counts (`desktop/src/audio/liveAudioBuffer.ts`):**
   - `segmentSamples`, `overlapSamples`, and `maxBufferedSamples` were initialized using the default `16000 Hz`. On Windows microphones running at `44100 Hz` / `48000 Hz`, segment timing was misaligned (`1.0s` instead of `3.0s`).
   - **Fix:** Stored `segmentSeconds`, `overlapSeconds`, and `maxBufferedSeconds`, and recomputed sample counts whenever `setSampleRate()` updates the active rate.

2. **Silent swallowing of native progressive insertion rejections (`desktop/src/App.tsx`):**
   - When `insert_transcript_text` returned `{ inserted: false, message }`, `onCommitDelta` silently dropped the reason with zero UI/widget feedback.
   - **Fix:** Surfaced the exact native rejection message to `console.warn` and `vaaniflow://widget-state` (`state: 'error'`).

3. **Live Typing status not forwarded to the floating widget (`desktop/src/App.tsx`):**
   - The `vaaniflow://widget-state` effect only observed `recorder.state` (Accuracy Mode), ignoring `liveRecorder.status` (`RECORDING`, `FINALIZING`, `ERROR`).
   - **Fix:** Extended the widget state forwarding effect to emit authoritative Live Mode status updates.

---

## 2. Real Multi-Segment Streaming Inference Evidence (Zero Mocks)

Real WAV fixture `D:\VaaniFlowData\benchmark_samples\en_tech_zira.wav` (`8.52s`, `16000 Hz`) split into **3 chronological segments** (`3.0s` segment, `0.5s` overlap) with **`is_final=false`** intermediate segments:

| Model | Language | Segments | Non-Empty Deltas | First-Text Latency (incl. cold load) | Progressive Output |
|---|---|---|---|---|---|
| `small` | `en` | `3` | **`3/3`** | `6392.7 ms` (`2710.5 ms` cold load) | `seq=0 (final=False)`: *"Create a REST API using FastAPI."*<br>`seq=1 (final=False)`: *"PostgreSQL, Python and JWT-authentication."*<br>`seq=2 (final=True)`: *"UTI authentication with a payment gateway."* |
| `hinglish-swift` | `hi-en` | `3` | **`3/3`** | `1619.5 ms` (`445.7 ms` cold load) | `seq=0 (final=False)`: *"Create arrest API using fast API."*<br>`seq=1 (final=False)`: *"Yah host grh SQL Python NJWT off."*<br>`seq=2 (final=True)`: *"Tea authentication with the payment gateway."* |

*Honest boundary note:* Fixed `3.0s` splits can cut a word mid-syllable (`"UTI"` / `"Tea"` vs `"authentication"`). Keeping **Accuracy Mode** as the default remains the right engineering decision.

---

## 3. Exact Files Modified

- `desktop/src/audio/liveAudioBuffer.ts`
- `desktop/src/App.tsx`

---

## 4. Fresh Regression Results

| Suite | Result | Exit Code |
|---|---|---|
| Frontend TypeScript (`tsc --noEmit`) | **PASS** — `0` errors | `0` |
| Frontend ESLint (`eslint src tests`) | **PASS** — **`0` errors, `0` warnings** | `0` |
| Frontend Vitest (`vitest run`) | **PASS** — **19/19 passed** (4 files, `11.90s`) | `0` |
| Frontend Vite Build (`vite build`) | **PASS** — `7.06s` (`main` `20.07 kB` gz, `widget` `2.01 kB` gz) | `0` |
| Backend Multi-Segment Live API (Small + Swift) | **PASS** — `3/3` deltas on both models | `0` |
| Backend Ruff / Pytest & Rust (unchanged) | **PASS** — `37/37` Pytest, `6/6` Rust (`fmt`/`check`/`clippy` `0/0`) | `0` |

---

## 5. Manual Notepad Verification Required (Before Installer Rebuild)

1. Launch `& ".\Start VaaniFlow.bat"`.
2. Toggle **Accuracy | Live** → **Live** on Home.
3. Focus **Notepad**, press **`Ctrl+Shift+Space`**, and speak continuously for 20–30 seconds (English, then Roman Hinglish).
4. Confirm text appears **before Stop**, additional text appends as you keep speaking, and pressing Stop inserts only the remainder (or reports the exact native insertion rejection message in the widget).
