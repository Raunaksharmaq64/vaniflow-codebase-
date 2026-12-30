# VaaniFlow — Recommended ASR Migration Plan

**Date:** 2026-12-30  
**Recommendation:** **Replace the Recognition Model (keep the existing `faster-whisper` / CTranslate2 runtime and modular `SpeechToTextProvider` architecture)**  
**Status:** **Awaiting Explicit User Approval Before Downloading Any New Model**

---

## 1. Strategic Decision

- **Do NOT replace the inference runtime yet.** `faster-whisper` (CTranslate2 CPU INT8) is already installed, fast, offline, MIT-licensed, and zero-bloat (no PyTorch/CUDA).
- **Do NOT add a local LLM.** An LLM cannot fix bad acoustic speech recognition and would crash or page on an 8 GB RAM laptop.
- **Do replace/evaluate the model weights** — stock Whisper `small` is under-trained on Indian-accent English + Roman Hinglish code-switching.

---

## 2. Maximum Two Approved Evaluation Candidates

### Candidate 1 — `Oriserve/Whisper-Hindi2Hinglish-Swift` (CTranslate2 INT8)
- **Why:** Purpose-built fine-tune of Whisper `base` specifically for **Hindi, Indian-accent English, and native Roman Hinglish** (no lossy Devanagari→Roman transliteration step needed!).
- **Disk Size:** `~78–150 MB` (CTranslate2 INT8 conversion).
- **Expected Peak RAM:** `~250–350 MB` (comfortably fits on 8 GB RAM even with browser/VS Code open).
- **Additional Dependencies:** **None** (runs directly inside existing `faster-whisper 1.2.1`).
- **License:** **Apache-2.0** (commercial redistribution permitted with attribution).
- **Caveat:** Because it is `base`-sized (~72.6M params), test carefully on complex technical English terms (`FastAPI`, `PostgreSQL`, `Next.js`).

### Candidate 2 — `whisper.cpp` / CT2 `large-v3-turbo` (`q5_0` or INT8) — *or* `Oriserve/Whisper-Hindi2Hinglish-Apex` (Turbo fine-tune)
- **Why:** Major jump in acoustic capacity (~809M params distilled from Whisper `large-v3` with only **4 decoder layers** instead of 32), giving far stronger Indian-accent English and noisy-speech recognition than `small`.
- **Disk Size:** `~547–574 MB` (`whisper.cpp` `ggml-large-v3-turbo-q5_0`) or `~850 MB–1.6 GB` (CTranslate2 INT8).
- **Expected Peak RAM:** `~1.5–2.6 GB` (`q5_0`) or `~2.5–3.0 GB` (CT2 INT8).
- **Additional Dependencies:** **None** for CT2 INT8; single standalone binary if choosing `whisper.cpp`.
- **License:** **MIT** (OpenAI `large-v3-turbo`) / **Apache-2.0** (`Oriserve/Whisper-Hindi2Hinglish-Apex`).
- **Caveat:** On an 8 GB RAM laptop with only `~1.3 GB` free RAM measured at idle, monitor paging closely during benchmark runs.

---

## 3. Simplified Core Pipeline (No Extra Features)

```
Microphone (16 kHz mono, clean uncolored)
  → Audio Validation & Anti-Aliased Resampling
  → Selected Speech Recognition Model (raw, native Roman Hinglish if Oriserve)
  → Minimal Normalization + Anti-Repetition Guard
  → Safe Win32 System-Wide Text Insertion
```

---

## 4. Exact Execution Steps (Only After User Approval)

1. User confirms **VaaniFlow audio playback** matches Windows Sound Recorder quality (rules out mic hardware/driver issue).
2. User approves downloading **Candidate 1** (and/or **Candidate 2**) into `D:\VaaniFlowData\models\`.
3. User drops a small set of real English + Hinglish `.wav` recordings into `D:\VaaniFlowData\benchmark_samples\human\`.
4. Run identical side-by-side offline benchmark comparing `small` vs **Candidate 1** (vs **Candidate 2**) on WER, Hinglish normalized WER, repetition loops, latency, and real peak RSS.
5. Keep the winning model as the single default, delete rejected test weights only if user asks.

**No models or packages have been downloaded or installed.**
