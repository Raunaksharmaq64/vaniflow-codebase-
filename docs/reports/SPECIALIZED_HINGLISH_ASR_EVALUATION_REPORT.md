# VaaniFlow — Specialized Hinglish ASR Model Evaluation Report

**Date:** 2026-12-30  
**Candidate:** `Oriserve/Whisper-Hindi2Hinglish-Swift` (`hinglish-swift`)  
**Status:** **Converted to CTranslate2 INT8, Verified in Production Faster Whisper, Temporary Venv Cleaned Up**  
**Installed Path:** `D:\VaaniFlowData\models\hinglish-swift` (`77.7 MB`)  
**Pending:** Real human microphone Hinglish comparison against `small` by user

---

## 1. Verified Official Specifications & Conversion Details

- **Source Repo:** `Oriserve/Whisper-Hindi2Hinglish-Swift` (`openai/whisper-base`, ~72.6M params)
- **License:** `apache-2.0` (official `README.md` preserved inside `D:\VaaniFlowData\models\hinglish-swift\`)
- **Conversion Method:** Isolated temporary CPU-only venv (`D:\DevCache\ct2-convert-venv` with `torch=2.16.0+cpu`, `cuda=False`, `transformers=5.27.1`, `ctranslate2=4.9.5`)
- **Final Output Files (`77.7 MB` total):**
  - `model.bin`: `76,396,677` bytes (`72.9 MB`)
  - `tokenizer.json`: `3,930,462` bytes
  - `vocabulary.json`: `1,119,967` bytes
  - `config.json`: `3,149` bytes
  - `generation_config.json`: `3,562` bytes
  - `preprocessor_config.json`: `339` bytes
  - `README.md`: `12,878` bytes
- **Published WER (official model card):** `google/fleurs` (`hi_in`): `35.09%`, `common_voice_20_0` (`hi`): `38.65%`, `Indic-Voices` (`hi`): `65.21%`.

---

## 2. Runtime Verification (Production PyTorch-Free `backend/.venv`)

- **Cold Load Time:** **`265.9 ms`** (`local_files_only=True`, `device=cpu`, `compute_type=int8`, `cpu_threads=4`)
- **Isolated RSS Memory:** Base `49.8 MB` → Loaded `145.6 MB` → Post-Inf `193.4 MB` → **Peak `288.9 MB`**
- **Native Roman Hinglish Output:** Verified — `language='hi'` outputs Roman script directly (no Devanagari or Urdu script).
- **Transliteration Bypass:** `backend/app/stt/engine.py` skips `devanagari_to_hinglish()` when `active_id == "hinglish-swift"`.

---

## 3. Side-by-Side Comparison (`hinglish-swift` vs `small` on Identical Local Fixtures)

| Sample | `hinglish-swift` (`77.7 MB`, `288.9 MB` peak) | `small` (`463.7 MB`, `691.7 MB` peak) |
|---|---|---|
| `en_tech_zira.wav` (`en`) | `Create arrest API using fast API, post grh SQL, Python and j w t authentication with a payment gateway.` (`1088.6 ms`) | `Create a REST API using FastAPI, PostgreSQL, Python and JWT authentication with a payment gateway.` (`3602.9 ms`) |
| `en_stack_david.wav` (`en`) | `We are building a full stack application using next dot j s Java and s q light for local storage.` (`1093.4 ms`) | Exact match (`0.0%` WER) |
| `en_intro_david.wav` (`en`) | `My name is rowing nakshaarma. I am developing an offline voice typing application called bani flow.` (`1439.3 ms`) | `My name is Rohan Naksharma. I am developing an offline voice typing application called VaniFlow.` |

**Honest Preliminary Finding:**
- **English / Technical Vocabulary:** **`small` is dramatically more accurate** than `hinglish-swift` (`small` gets `FastAPI`, `PostgreSQL`, `Next.js`, `JWT`, `SQLite` exact; `hinglish-swift` splits/misspells them due to `whisper-base` capacity).
- **Roman Hinglish:** `hinglish-swift` produces **native Roman Hinglish** directly with **~3× faster latency** and **~2.4× lower peak RAM** — it should now be tested on **your real human Hinglish microphone recordings** against `small`.

---

## 4. Cleanup Verification

Temporary directories removed from `D:\DevCache\`:
- `D:\DevCache\ct2-convert-venv`
- `D:\DevCache\ct2-pip-cache`
- `D:\DevCache\ct2-hf-cache`
- `D:\DevCache\ct2-tmp`
- `D:\DevCache\ct2-swift-src`

Production `backend/.venv` remains 100% PyTorch-free. Existing `tiny`, `base`, and `small` models remain intact in `D:\VaaniFlowData\models\`.

---

## 5. Recommended Next Step for User

Restart VaaniFlow via `scripts/dev.ps1`, select **`HINGLISH-SWIFT · Ready`** in **Local Model** on the Dashboard, and test a real Hinglish sentence alongside **`SMALL · Ready`**. Do **not** set `hinglish-swift` as permanent default for English unless your real-mic testing proves it beats `small`.
