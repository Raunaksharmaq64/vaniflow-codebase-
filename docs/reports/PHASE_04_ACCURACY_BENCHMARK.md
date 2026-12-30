# VaaniFlow — Phase 4 Accuracy Benchmark Report

**Date:** 2026-12-30  
**Hardware:** Windows 11, AMD Ryzen 5, 7.28 GB RAM total, CPU INT8 inference (`cpu_threads=4`)  
**Engine:** Faster Whisper `1.2.1` + CTranslate2 `4.9.5` + Silero VAD (`onnxruntime 1.32.0`)  
**Offline Enforcement:** `local_files_only=True`, `HF_HUB_DISABLE_TELEMETRY=1`, zero external API calls  
**Models Directory:** `D:\VaaniFlowData\models` (`tiny`, `base`, `small`)  
**Raw Results JSON:** `D:\VaaniFlowData\benchmark_samples\results_phase4.json`  
**Harness:** [scripts/benchmark_phase4.py](../../scripts/benchmark_phase4.py)

> [!IMPORTANT]
> **Evaluation Dataset Scope (Honest Disclosure):**  
> The automated quantitative suite below uses 10 reproducible, locally generated **Windows `System.Speech` (en-US, David & Zira)** WAV fixtures (covering English, technical terms, numbers, fast speech, pauses, quiet+DC-offset audio, noisy SNR ~12 dB audio, and pure 2s silence). Because no local Hindi TTS voice is installed on this machine and no real user microphone recordings have been supplied yet, **real human Hindi, Hinglish, and Indian-accent English WER/CER remain `NOT RUN`**. Users can drop real `.wav` clips into `D:\VaaniFlowData\benchmark_samples\manifest.json` and re-run `scripts/benchmark_phase4.py` offline.

---

## 1. Authorized Model Inventory (`D:\VaaniFlowData\models`)

| Model | Repo ID | Disk Size (`model.bin`) | Total Dir Size | Status |
|---|---|---|---|---|
| `tiny` | `Systran/faster-whisper-tiny` | `75,538,270` B | `74.6 MB` | Downloaded & Verified |
| `base` | `Systran/faster-whisper-base` | `145,217,532` B | `141.0 MB` | Reused Existing Install |
| `small` | `Systran/faster-whisper-small` | `483,546,902` B | `463.7 MB` | Downloaded & Verified |

*No `medium`, `large`, `large-v3-turbo`, or local LLM GGUF weights were downloaded.*

---

## 2. Tiny vs Base vs Small — Measured Accuracy & Latency

All runs executed sequentially (single-model residency) on identical WAV fixtures via `FasterWhisperEngine.transcribe()`.

| Model | Profile | Enhance | Avg WER | Avg CER | Avg Latency | Avg RTF | Silence Hallucinations |
|---|---|---|---|---|---|---|---|
| `tiny` | `fast` (`beam=1`) | On | `17.14%` | `7.28%` | `564.8 ms` | `0.082` | `0` |
| `tiny` | `fast` (`beam=1`) | Off | `15.56%` | `7.14%` | `558.9 ms` | `0.082` | `0` |
| `tiny` | `balanced` (`beam=3`) | On | `14.18%` | `6.35%` | `564.6 ms` | `0.082` | `0` |
| `tiny` | `balanced` (`beam=3`) | Off | `13.33%` | `6.33%` | `562.3 ms` | `0.082` | `0` |
| `tiny` | `accuracy` (`beam=5`) | On | `14.18%` | `6.35%` | `591.5 ms` | `0.087` | `0` |
| `tiny` | `accuracy` (`beam=5`) | Off | `12.59%` | `6.09%` | `582.2 ms` | `0.085` | `0` |
| `base` | `fast` (`beam=1`) | On | `14.82%` | `7.51%` | `1020.8 ms` | `0.150` | `0` |
| `base` | `fast` (`beam=1`) | Off | `14.82%` | `7.51%` | `1013.8 ms` | `0.149` | `0` |
| `base` | `balanced` (`beam=3`) | On | `14.82%` | `7.27%` | `1089.0 ms` | `0.159` | `0` |
| `base` | `balanced` (`beam=3`) | Off | `14.82%` | `7.27%` | `1081.6 ms` | `0.158` | `0` |
| `base` | `accuracy` (`beam=5`) | On | `14.82%` | `7.27%` | `1114.2 ms` | `0.163` | `0` |
| `base` | `accuracy` (`beam=5`) | Off | `14.82%` | `6.91%` | `1137.9 ms` | `0.166` | `0` |
| **`small`** | **`fast` (`beam=1`)** | **On** | **`8.89%`** | **`5.62%`** | **`3029.6 ms`** | **`0.444`** | **`0`** |
| `small` | `fast` (`beam=1`) | Off | `8.89%` | `5.85%` | `3002.1 ms` | `0.441` | `0` |
| **`small`** | **`balanced` (`beam=3`)** | **On** | **`8.89%`** | **`5.38%`** | **`3192.7 ms`** | **`0.468`** | **`0`** |
| `small` | `balanced` (`beam=3`) | Off | `8.89%` | `5.61%` | `3277.0 ms` | `0.481` | `0` |
| `small` | `accuracy` (`beam=5`) | On | `9.63%` | `6.54%` | `3931.4 ms` | `0.574` | `0` |
| `small` | `accuracy` (`beam=5`) | Off | `10.37%` | `5.73%` | `3254.1 ms` | `0.476` | `0` |

---

## 3. Actual Failed Recognition Examples (`balanced`, `enhance=True`)

- **Technical Vocabulary (`FastAPI`, `PostgreSQL`, `Next.js`, `Java`, `Python`, `JWT authentication`, `payment gateway`, `full stack`):**
  - `tiny` split `FastAPI` → `Fast API` (`13.33%` WER) and `Notepad` → `note pad` (`14.29%` WER).
  - `base` split `FastAPI` → `FAST API` (`20.0%` WER).
  - **`small` achieved `0.0%` WER on ALL technical, fast-speech, and pause samples (`en_tech_zira`, `en_stack_david`, `en_dev_ids_david`, `en_tech_quiet_dc`, `en_fast_david`, `en_pauses_zira`).**
- **Proper Nouns (US-English TTS pronunciation of Indian names):**
  - `en_intro_david` REF: `My name is Raunak Sharma. ... called VaaniFlow.`
    - `tiny`: `Roam Naksharmat` / `Vaniflow` (`20.0%` WER)
    - `base`: `Rowan Nakhsharma` / `Vani Flu` (`26.67%` WER)
    - `small`: `Rohan Naksharma` / `VaniFlow` (`20.0%` WER) — *fixable cleanly via VaaniFlow Personal Dictionary.*
- **Numbers (`en_numbers_zira`):**
  - REF: `My order amount is twelve thousand five hundred rupees and the ticket number is 4289.`
  - `tiny`/`base`/`small` ALL correctly transcribed: `My order amount is 12,500 rupees and the ticket number is 4,289.`
  - The reported `40.0%` WER is a **spelled-out vs numeral formatting difference**, not a recognition error.
- **Noisy Speech (`en_intro_noisy`, ~12 dB SNR):**
  - `tiny`: `Rowan Nucharmak` / `Bonnie Flow` (`26.67%` WER)
  - `base`: `Rowan Nutsharmat` / `Bonnie Flow` (`26.67%` WER)
  - `small`: `Rohan Nacharma` / `VaniFlow` (`20.0%` WER — preserved `VaniFlow` even under noise!)
- **Pure Silence (`silence_2s`):**
  - `0` hallucinations across all 18 configurations.

---

## 4. Audio Enhancement Verification (`enhance=True` vs `enhance=False`)

- **`small`:** DC offset removal + bounded peak normalization improved CER on both `fast` (`5.85%` → `5.62%`) and `balanced` (`5.61%` → `5.38%`), while preserving `8.89%` WER.
- **`base`:** Identical WER (`14.82%`) and CER (`7.27%`) on `balanced`.
- **`tiny`:** Slight regression on `tiny` (`12.59%`–`15.56%` off vs `14.18%`–`17.14%` on), likely due to `tiny`'s lower noise robustness.
- **Conclusion:** Keep `enhance_audio=True` as default for `small`/`base`, and expose it cleanly as optional. No RNNoise/heavyweight dependency is justified.

---

## 5. Selected Default Model & Profile Recommendation

- **Best Accuracy Default:** **`small` + `balanced` (`beam_size=3`) + `enhance_audio=True`**
  - Lowest CER (`5.38%`), lowest WER (`8.89%`, **`0.0%` on technical sentences**), `0` silence hallucinations, faster than real time (`RTF 0.468`), peak RSS `691.7 MB`.
- **Best Low-RAM / Low-Latency Option:** **`base` + `balanced`** (`RTF 0.159`, `peak RSS 315.4 MB`).
- **Avoid `accuracy` (`beam=5`) as default:** It increased latency (`3192.7` → `3931.4 ms`) and slightly hurt WER on `small` (`8.89%` → `9.63%`–`10.37%`).

---

## 6. Local LLM Refinement Recommendation

**Recommendation: Do NOT install a local LLM GGUF model yet.**
- On an **8 GB RAM** laptop (`1.32 GB` free RAM measured before loading Whisper), `small` already peaks at `691.7 MB` RSS. Adding even a quantized 1.5B–3B Q4_K_M LLM (`~1.0–2.0 GB` weights + KV cache) risks paging/OOM during dictation.
- The deterministic local refinement pipeline + user Personal Dictionary already covers filler cleanup, sentence casing, punctuation, identifier preservation, and exact brand/name replacement at `<1 ms` CPU cost.
- Candidate future option (requires separate user approval & RAM check): `Qwen2.5-1.5B-Instruct-Q4_K_M` (`~1.0 GB`, Apache-2.0) loaded *only after* unloading Whisper.
