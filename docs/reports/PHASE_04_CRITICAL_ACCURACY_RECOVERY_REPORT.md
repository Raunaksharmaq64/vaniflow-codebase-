# VaaniFlow — Phase 4 Critical Speech Accuracy Recovery Report

**Date:** 2026-12-30  
**Status:** **Root Causes Found & Fixed — Awaiting Real Human Microphone Verification by User**  
**Phase 5 Started:** No  
**Claimed Completion:** No — recovery is **not** marked complete until the user confirms real voice typing accuracy has substantially improved.

---

## 1. Confirmed Root Causes Found in Live Codebase

These defects were **actually present in the running code** and directly explain both poor accuracy (`1/100`) and missing/empty typed text:

1. **Missing `await context.resume()` in `desktop/src/audio/captureAdapter.ts` (Missing Text Root Cause)**
   - Creating `new AudioContext()` inside an async global-shortcut IPC callback can leave the context in `'suspended'` state on Chromium/WebView2.
   - When suspended, `onaudioprocess` fires **zero times**, producing a `44-byte` empty WAV rejected by the backend (`Recording is too short`).
   - **Fix:** Explicitly `await context.resume()` when `context.state === 'suspended'`, and throw a clear actionable error if `totalSamples === 0` instead of silently uploading an empty WAV.

2. **Naive Linear Resampling Without Anti-Aliasing in `backend/app/audio/processing.py` (Audio Distortion Root Cause)**
   - WebView2 captures at `48,000 Hz` by default when `AudioContext` is opened without `{ sampleRate: 16000 }`.
   - The previous `_resample_linear()` downsampled `48 kHz → 16 kHz` with **no low-pass anti-aliasing filter**, folding frequencies above `8 kHz` directly into the speech band and corrupting consonants (`s`, `sh`, `t`, `k`, `ch`, `p`, `f`).
   - **Fix:** Replaced with a **63-tap Hanning-windowed sinc low-pass FIR filter** + NumPy interpolation before downsampling, AND requested `new AudioContext({ sampleRate: 16_000 })` on capture.

3. **Poisoned Hardcoded `initial_prompt` in `backend/app/stt/engine.py` (Hallucination & Accuracy Root Cause)**
   - Every Hindi/Hinglish recording previously passed a hardcoded personal prompt (`"नमस्ते, मेरा नाम रौनक शर्मा है। Main ek full stack application develop kar raha hoon."`).
   - That biased Whisper's decoder toward unrelated words and names on every single utterance.
   - **Fix:** Removed all hardcoded personal `initial_prompt` strings. Added explicit `raw_diagnostic` mode that bypasses enhancement, transliteration, dictionary rules, and refinement so pure Whisper output can be inspected directly.

4. **Aggressive WebRTC Processing (`echoCancellation: true`, `autoGainControl: true`) in `desktop/src/audio/captureAdapter.ts`**
   - Enabling browser echo cancellation and auto-gain on top of Windows laptop microphone processing causes robotic double-processing and clipped syllables.
   - **Fix:** Switched to clean uncolored capture (`echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`).

5. **Stale Default Model (`base`) in `desktop/src/App.tsx`**
   - Even after installing Whisper `small` (`8.89%` WER, `0.0%` on technical sentences in our benchmark), `App.tsx` still defaulted to `base` (`14.82%` WER).
   - **Fix:** Automatically selects `small` when installed (persisted in `localStorage`), falling back to `base` or the first installed model.

---

## 2. Diagnostic Tools Added for User Verification (No New Pages / Zero External Uploads)

- **Raw diagnostic mode** checkbox in `DashboardPage`: bypasses audio enhancement, transliteration, dictionary rules, and refinement in one click so you can compare pure Whisper output vs final text.
- **Silero VAD** checkbox in `DashboardPage`: toggle VAD on/off cleanly if quiet speech is getting trimmed.
- **In-memory local audio playback** (`<audio controls>`) + capture stats (`duration`, `sampleRate`, `sampleCount`, `wavBytes`, `RMS`, `Peak`) right under the transcript box. Audio lives strictly in memory (`URL.createObjectURL`), is never written to disk, and is revoked on unmount/re-record.
- **Raw vs final transcript comparison line** shown whenever `raw_text !== text`.

---

## 3. Verification Status & Honest Limitations

- **Dependencies added/removed:** None (reused existing `numpy` inside `backend/.venv`).
- **Real human microphone accuracy:** Still **`UNVERIFIED`** until the user tests live speech after these fixes.
- **Recommended next manual test by user:**
  1. Restart VaaniFlow (so the updated frontend bundle and live backend are active).
  2. Confirm **Local Model** shows **`SMALL · Ready`**.
  3. Record a 5-second English sentence in the **Dashboard** and press the **Play** button on the local audio player to confirm your microphone sounds crisp, loud, and complete (not silent or distorted).
  4. Test the same sentence with **Raw diagnostic mode** checked and unchecked.
  5. Test a 5-second Hinglish sentence with `Hinglish` and compare `Raw Whisper` vs final output.
  6. Test **Global Shortcut** (`Ctrl+Shift+Space`) in **Notepad** and verify text insertion succeeds.
  7. Report back the exact **capture stats** (`duration`, `sampleRate`, `RMS`, `Peak`), whether playback sounds clear, and 2–3 real `spoken vs output` examples.
