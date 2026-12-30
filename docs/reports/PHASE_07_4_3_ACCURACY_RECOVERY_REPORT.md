# VaaniFlow — Phase 7.4.3 Accuracy Recovery & Hallucination Elimination Report

**Date:** 2026-12-30  
**Reported Failure:** Spoken `"Hello, hi, my name is Raunak Sharma."` produced `"halal lulu Hai Hai My name is paarevinen meesvona kunak saramama تحال حاللو مر... halo my name is Rona Dhonak Sarma"`.  
**Status:** **Root Causes Fixed & Verified via Automated Regression — Physical Microphone Re-Test Required**

---

## 1. Confirmed Root Causes & Fixes

1. **No Unexpected-Script Hallucination Guard (`backend/app/stt/script_guard.py`, `backend/app/stt/engine.py`):**
   - Forcing `whisper_lang="hi"` on `hinglish-swift` during short/quiet English speech could emit Arabic/Urdu script (`تحال حاللو مر`) and phonetic hallucinations.
   - **Fix:** Added `backend/app/stt/script_guard.py` detecting Arabic/Urdu (`\u0600–\u06FF`, Supplement, Extended-A, Presentation Forms), Cyrillic, Hebrew, Thai, CJK, and Hangul in `en`/`hi-en`/`hi` modes.
   - When triggered, `engine.py` performs **one safe retry** (`beam_size=1`, `temperature=0.0`, `repetition_penalty=1.22`, `vad_filter=True`, and drops forced `whisper_lang="hi"` on `hi-en`).
   - If unexpected script persists, `result.unexpected_script = True` and `submit_live_segment` **withholds the segment from progressive external insertion** (`delta_text = ""`, `withheld_from_insertion = True`) instead of stripping characters or typing garbage into Notepad.

2. **Live Mode Skipped `enhance_audio()` (`backend/app/api/v1.py`):**
   - Accuracy Mode runs `enhance_audio(processed)` (DC offset removal + bounded peak normalization), whereas `submit_live_segment` passed raw unboosted quiet microphone audio directly to Faster Whisper.
   - **Fix:** Wired `enhance_audio(processed)` into `submit_live_segment` to match Accuracy Mode.

3. **Rigid `3.0s` Phrase Segmentation (`desktop/src/audio/liveAudioBuffer.ts`, `useLiveVoiceRecorder.ts`):**
   - Short `3.0s / 0.5s` slices chopped natural speech mid-word and increased boundary hallucinations.
   - **Fix:** Increased defaults to **`4.5s` segment / `0.75s` overlap** (`0.005` silence threshold).

---

## 2. Fresh Regression Results

| Suite | Result | Exit Code |
|---|---|---|
| Backend Ruff (`ruff check app tests`) | **PASS** — `All checks passed!` | `0` |
| Backend Pytest (`pytest -q`) | **PASS** — **40/40 passed** (incl. 3 new `test_script_guard.py` tests covering Arabic/Urdu/Cyrillic/CJK blocking + `16/44.1/48 kHz` 3.0s duration preservation) | `0` |
| Frontend TypeScript (`tsc --noEmit`) | **PASS** — `0` errors | `0` |
| Frontend ESLint (`eslint src tests`) | **PASS** — **`0` errors, `0` warnings** | `0` |
| Frontend Vitest (`vitest run`) | **PASS** — **19/19 passed** (`21.16s`) | `0` |
| Frontend Vite Build (`vite build`) | **PASS** — `9.36s` (`main` `20.08 kB` gz, `widget` `2.01 kB` gz) | `0` |

---

## 3. Manual Re-Test Instructions

1. Restart with `& ".\Start VaaniFlow.bat"`.
2. Switch **Accuracy | Live** → **Live** (or test **Accuracy** first as baseline).
3. Test English (`small`) with `"Hello everyone, my name is Raunak Sharma. I am developing an offline voice typing application."`
4. Test Roman Hinglish (`hinglish-swift`) with `"Hello dosto, mera naam Raunak Sharma hai. Main ek offline voice typing software develop kar raha hoon."`
5. Verify no Arabic/Urdu or unrelated script appears in Notepad.
6. *Honest note:* Human microphone WER/CER benchmarking remains pending your live recordings; no fabricated accuracy percentages are reported.
