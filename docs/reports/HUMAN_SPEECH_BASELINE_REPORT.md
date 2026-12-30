# VaaniFlow — Human Speech Baseline Report

**Date:** 2026-12-30  
**Status:** **Real Human Audio Dataset Pending User Recordings**  
**Synthetic Benchmarks Excluded:** Per product recovery rules, synthetic Windows `System.Speech` (en-US) results are **not** used as evidence of real Indian-accent English or Hinglish accuracy.

---

## 1. Current Reported Human Baseline

From the user's actual physical microphone testing:

| Metric | User-Reported Result | Target |
|---|---|---|
| Indian-accent English accuracy | **`20 / 100`** | WER `< 10%` |
| Natural Roman Hinglish accuracy | **`20 / 100`** | Normalized WER `< 15%` |
| Repetition hallucination | Previously observed: `"Jai hin jai bharat mera naam ronak Sharma hai teekha raha hai, school teacher teekha raha hai..."` (anti-repetition fix applied, **not yet confirmed on real mic**) | Zero abnormal loops |

---

## 2. Why Earlier Automated Tests Missed This

1. Synthetic Windows TTS (`en-US` David & Zira) has zero background room noise, zero Indian-accent vowel/consonant variation, zero breath/plosive artifacts, and zero Hindi-English code-switching.
2. No physical microphone recordings (`.wav`) from the user are currently stored in `D:\VaaniFlowData\benchmark_samples\human\`.
3. Therefore, before swapping ASR models or runtimes, we must **verify whether the microphone audio captured by VaaniFlow itself is clean**.

---

## 3. Two-Minute Human Audio Check (Required First)

Before downloading any new model:

1. **Windows Sound Recorder comparison:** Record one 10-second sentence (5s English + 5s Hinglish) in Windows **Sound Recorder** and play it back. Note if it sounds crisp and loud.
2. **VaaniFlow Dashboard playback:** Record the same sentence in VaaniFlow **Dashboard** with **Raw diagnostic mode** checked and press **Play** on the in-memory `<audio controls>` player.
3. **Compare the two:**
   - If **VaaniFlow sounds muffled, quiet, distorted, or shorter** than Sound Recorder → fix capture / selected Windows microphone device first.
   - If **both sound equally crisp and loud** → the bottleneck is 100% the **Whisper `small` model** on Indian-accent English / Hinglish.

---

## 4. Standardized Evaluation Protocol for Approved Candidates

Once 10–30 real recordings are placed in `D:\VaaniFlowData\benchmark_samples\human\` and listed in `human_manifest_template.json`:

- Disable optional refinement, dictionary replacements, and transliteration during raw comparison.
- Measure **independently** on identical `.wav` files:
  - English WER / CER
  - Hinglish normalized WER
  - Technical vocabulary (`FastAPI`, `PostgreSQL`, `Next.js`, `Java`, `Python`, `authentication`, `payment gateway`)
  - Proper names & numbers
  - Repetition hallucination count
  - Cold/warm latency, RTF, peak RSS RAM, and CPU usage
