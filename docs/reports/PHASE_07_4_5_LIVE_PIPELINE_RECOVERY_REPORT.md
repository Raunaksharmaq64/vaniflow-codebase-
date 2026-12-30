# VaaniFlow — Phase 7.4.5 Live Pipeline Recovery Report

**Date:** 2026-12-30  
**Status:** **Pause-Aware Natural Phrase Segmentation Implemented (Zero Overlap on Clean Pauses) — Physical Microphone Re-Test Pending**  
**Phase 8 Started:** No

---

## 1. Confirmed Baseline (Phase 7.4.4 Human Test)

| Configuration | Model | WER | CER |
|---|---|---:|---:|
| **English Accuracy** | `small` (`en`) | **`6.67%`** | **`2.20%`** |
| **Hinglish Accuracy** | `hinglish-swift` (`hi-en`) | **`5.88%`** | **`1.01%`** |
| English Live (fixed `4.5s / 0.75s`) | `small` (`en`) | `86.67%` | `57.14%` |
| Hinglish Live (fixed `4.5s / 0.75s`) | `hinglish-swift` (`hi-en`) | `194.12%` | `139.39%` |

Both **Accuracy Modes** are confirmed accurate (`6.67%` / `5.88%` WER), proving the microphone, `captureAdapter.ts`, `enhance_audio()`, `engine.py`, and deterministic language-to-model routing are healthy.

---

## 2. Confirmed Root Cause of Live Mode Repetitions & Hallucinations

Fixed-timer slicing (`4.5s` segment + `0.75s` overlap) cut **mid-word** during continuous speech and re-sent trailing overlap. Faster Whisper hallucinated/duplicated cut syllables (`"Hello, hello"`, `"My name is Donna. My name is Ronak Sharma"`, `"Ty ty ty ty"`, `"pink pink pink"`, `"haan haan haan"`), which `reconcile_overlap()` could not deduplicate whenever two hypotheses phrased the overlap differently.

---

## 3. Exact Fix Implemented

Upgraded `desktop/src/audio/liveAudioBuffer.ts` and `desktop/src/hooks/useLiveVoiceRecorder.ts` to **natural pause-aware phrase segmentation**:

- **Minimum speech before pause cut:** `2.0s`
- **Natural pause threshold:** `0.55s` trailing silence (`rms < 0.006`)
- **Safety ceiling:** `10.0s` for continuous speech with no pause
- **Overlap:** **`0.0s` on clean natural pauses and final flush** (eliminates mid-word overlap duplicates!). Tiny `0.35s` overlap kept *only* when forced to cut at the `10.0s` ceiling.
- Accuracy Mode and deterministic language → model routing (`en → small`, `hi-en → hinglish-swift`) were preserved untouched.

---

## 4. Fresh Regression Results

| Suite | Result | Exit Code |
|---|---|---|
| Frontend TypeScript (`tsc --noEmit`) | **PASS** — `0` errors | `0` |
| Frontend ESLint (`eslint src tests`) | **PASS** — **`0` errors, `0` warnings** | `0` |
| Frontend Vitest (`vitest run`) | **PASS** — **22/22 passed** (5 files, `13.90s`, incl. zero-overlap pause boundary tests) | `0` |
| Frontend Vite Build (`vite build`) | **PASS** — `6.38s` (`main` `20.52 kB` gz, `widget` `2.01 kB` gz) | `0` |
| Backend (unchanged) | **PASS** — `ruff` `0`, `pytest` **40/40** | `0` |
| Rust (unchanged) | **PASS** — `fmt`/`check`/`clippy` `0/0`, `test` **6/6** | `0` |

---

## 5. Manual Acceptance Re-Test

1. Restart with `& ".\Start VaaniFlow.bat"`.
2. Switch **Accuracy | Live** → **Live**, focus Notepad, press `Ctrl+Shift+Space`.
3. Speak naturally with brief half-second pauses between phrases:
   - English (`small`): `"Hello everyone, my name is Raunak Sharma."` *(pause)* `"I am developing an offline voice typing application."`
   - Hinglish (`hinglish-swift`): `"Hello dosto, mera naam Raunak Sharma hai."` *(pause)* `"Main ek offline voice typing software develop kar raha hoon."`
4. Confirm each complete phrase appears cleanly **before Stop** without `"Hello, hello"` or `"Ty ty ty ty"` repetition.
