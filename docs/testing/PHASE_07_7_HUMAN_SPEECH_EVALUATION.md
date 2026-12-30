# VaaniFlow — Phase 7.7 Human Speech Evaluation Plan

**Status:** `PENDING` (No fabricated human recordings; template exists at `D:\VaaniFlowData\benchmark_samples\human_manifest_template.json`.)

## Target Dataset (60 Utterances)
- **20 Indian English** utterances (short, long, fast, slow, pauses, quiet, moderate noise).
- **20 Roman Hinglish** utterances (natural code-switching, conversational phrases).
- **10 technical vocabulary** utterances (`VaaniFlow`, `React`, `TypeScript`, `FastAPI`, `SQLite`, `PostgreSQL`, `Rust`, `CTranslate2`, `Faster Whisper`, `GitHub`, `API`, `CPU`, `RAM`, `WebView2`).
- **10 names, numbers, dates & mixed-language** utterances.

## Evaluation Protocol
1. Record with consent in quiet and moderate-noise rooms using the target laptop microphone.
2. Keep reference transcripts fixed; report strict and normalized WER/CER separately for Roman Hinglish.
3. Track substitutions, deletions, insertions, repetition loops, unexpected scripts, and silence hallucinations.
4. Remove private temporary audio after scoring unless the user explicitly approves retention.
