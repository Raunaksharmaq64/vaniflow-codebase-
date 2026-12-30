# VaaniFlow — Speech Recognition Engine Comparison Report

**Date:** 2026-12-30  
**Target Hardware:** Windows 11, AMD Ryzen 5 (4C/8T), `7.28 GB` RAM total (`~1.32 GB` free measured at idle), CPU-only  
**Mandatory Targets:** Indian-accent English + natural Roman Hinglish, 100% offline, zero paid APIs, commercial-safe license  
**Storage:** `D:\VaaniFlowData` (`~215 GB` free)

> [!NOTE]
> Published model specs/licenses are verified from model cards and official documentation. RAM/latency values not yet executed locally on this Ryzen 5 machine are explicitly marked **(est.)**. No new models or frameworks were downloaded or installed for this report.

---

## Candidate Matrix

| Candidate | Architecture & Params | Languages / Hinglish | Output Script | Disk Size | Peak RAM (CPU) | CPU Latency | License | Windows Deps | Verdict |
|---|---|---|---|---|---|---|---|---|---|
| **Faster Whisper `small` (INT8)** *(current)* | Whisper Encoder-Decoder (~244M) | Multilingual; weak Hinglish on real mic | Devanagari/Latin (needs transliteration for `hi-en`) | `463.7 MB` *(measured)* | `691.7 MB` *(measured)* | `~3.19s` avg, `RTF 0.47` *(measured)* | MIT | Already installed | **Current baseline** (insufficient on real user mic: 20/100) |
| **Faster Whisper `medium` (INT8)** | Whisper Encoder-Decoder (~769M) | Multilingual; better than `small` | Devanagari/Latin | `~750–900 MB` | `~0.9–1.5 GB` *(est.)* | Slow (32 decoder layers; `~1.0–1.5× RT` est.) | MIT | None | **Skip** — superseded by `large-v3-turbo` (4 decoder layers) |
| **Faster Whisper `large-v3-turbo` (INT8)** | Distilled Whisper Large-v3 (~809M, 4 decoder layers) | Strong multilingual + Indian English; better code-switching | Devanagari/Latin | `~1.5–1.6 GB` | `~2.5–3.0 GB` *(est.)* | Moderate (`4–8×` faster than `large-v3`; `~0.7–1.2× RT` est.) | MIT | None | **Strong Candidate #2** (verify RAM headroom on 8 GB laptop) |
| **`whisper.cpp` `ggml-large-v3-turbo-q5_0`** | Distilled Whisper Large-v3 (~809M, `q5_0`) | Same weights/accuracy class as `large-v3-turbo` | Devanagari/Latin | `~547–574 MB` | `~1.5–2.6 GB` *(est.)* | Moderate (AVX2 C++) | MIT | Needs `whisper.cpp` binary | **Alternative runtime option** if CT2 INT8 disk/RAM too tight |
| **`Oriserve/Whisper-Hindi2Hinglish-Swift` (CT2 INT8)** | Fine-tuned Whisper Base (~72.6M) | **Purpose-built Hindi / Indian-English / Hinglish** | **Native Roman Hinglish** | `~78–150 MB` | `~250–350 MB` *(est.)* | Very fast (`~0.15× RT` est.) | Apache-2.0 | **None** (uses existing `faster-whisper`) | **Strong Candidate #1** (test first — tiny, zero new deps) |
| **`Oriserve/Whisper-Hindi2Hinglish-Apex` (CT2 INT8)** | Fine-tuned Whisper `large-v3-turbo` (~809M) | **Purpose-built Hindi / Indian-English / Hinglish** | **Native Roman Hinglish** | `~850 MB–1.6 GB` *(est., quantized)* | `~2.0–3.0 GB` *(est.)* | Moderate | Apache-2.0 | None (if CT2 INT8 converted) | **High-value future option** (native Roman Hinglish on Turbo!) |
| **`Oriserve/Whisper-Hindi2Hinglish-Prime`** | Fine-tuned Whisper `large-v3` (~1.55B–2B) | Purpose-built Hinglish | Native Roman Hinglish | `>2 GB` quantized | `>3.5 GB` *(est.)* | Too slow on CPU-only Ryzen 5 | Apache-2.0 | None | **Reject** — exceeds safe 8 GB CPU-only budget |
| **AI4Bharat `IndicConformer-600M` (ONNX INT8)** | Conformer-Large CTC+RNN-T (~600M) | 22 Indian languages; **weak English/code-switching** | Native Indic scripts (requires language mask) | `~630 MB` (encoder `622 MB` + decoder `5.5 MB`) | `~1.0–1.5 GB` *(est.)* | Fast (non-autoregressive CTC) | MIT | `onnxruntime` (already installed) | **Reject for Hinglish** — model card recommends other models for code-switching & English |
| **`sherpa-onnx` Indic/Hinglish packs** | Various (Conformer/Whisper ONNX) | Split models (`hi` ~197 MB, `en` ~170 MB) or Whisper repack | Depends on model | `170–500 MB` | `~0.5–1.5 GB` *(est.)* | Fast | MIT / CC-BY-4.0 / Apache-2.0 | New `sherpa-onnx` runtime | **Defer** — adds runtime without beating native CT2 Whisper weights |
| **Vosk `vosk-model-en-in-0.5`** | Kaldi TDNN | Indian English **only** (no Hinglish) | Latin (English only) | `~971 MB` | `~1.2–1.8 GB` *(est.)* | Very fast | Apache-2.0 | New `vosk` runtime | **Reject** — huge disk footprint & zero Hinglish support |

---

## Key Technical Takeaways

1. **Runtime swap alone won't fix 20/100 accuracy.** Moving the same `small` weights from `faster-whisper` to `whisper.cpp` or `sherpa-onnx` changes latency/RAM slightly, **not** recognition quality. The **training data and model size** are what determine Indian-accent English and Roman Hinglish accuracy.
2. **Why `Oriserve/Whisper-Hindi2Hinglish` stands out:** Unlike stock OpenAI Whisper (which outputs Devanagari or Urdu and requires lossy rule-based transliteration), Oriserve's models are **specifically fine-tuned to output natural Roman Hinglish directly** (Apache-2.0) and share the standard Whisper architecture compatible with `faster-whisper` / CTranslate2.
3. **Why `IndicConformer` and `Vosk` are rejected for this product:** `IndicConformer` excels at single-script Indic languages but explicitly has structural limitations on Hindi-English code-switching; `Vosk` (`en-in`) is `971 MB` and English-only.
4. **8 GB RAM reality check:** With only `~1.32 GB` free RAM measured when idle on this machine, **`large-v3-turbo` CT2 INT8 (`~2.5–3 GB` RAM)** will require closing heavy browser tabs during inference — whereas **`Whisper-Hindi2Hinglish-Swift`** fits effortlessly (`~300 MB` RAM).
