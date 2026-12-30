# VaaniFlow — Phase 6 Real Human Accuracy Benchmark

**Date:** 2026-12-30  
**Status:** **BLOCKED (Awaiting User Real Human Microphone Recordings)**

Synthetic Windows TTS (`en-US`) results are intentionally excluded as acceptance evidence for Indian-accent English and Roman Hinglish.

## Ready Benchmark Harness

- Harness: [scripts/benchmark_phase4.py](../../scripts/benchmark_phase4.py)
- Template manifest: `D:\VaaniFlowData\benchmark_samples\human_manifest_template.json`
- Place real 16 kHz mono `.wav` recordings under `D:\VaaniFlowData\benchmark_samples\human\` covering:
  - 15 Indian-accent English sentences
  - 15 natural Roman Hinglish sentences
  - 10 technical vocabulary sentences (`FastAPI`, `PostgreSQL`, `Next.js`, `Java`, `Python`, `authentication`, `payment gateway`)
  - 5 names and numbers sentences
  - 5 silence, pause, or background noise recordings
- Run identical comparison across `small` and `hinglish-swift`:
  ```powershell
  backend\.venv\Scripts\python.exe scripts\benchmark_phase4.py `
    --models-dir D:\VaaniFlowData\models `
    --manifest D:\VaaniFlowData\benchmark_samples\human_manifest_template.json `
    --models small,hinglish-swift `
    --profiles balanced `
    --enhance true,false `
    --output D:\VaaniFlowData\benchmark_samples\results_phase6_human.json
  ```

## Preliminary Non-Human Observations (For Context Only)
- On clean technical English (`FastAPI`, `PostgreSQL`, `Next.js`, `JWT`, `SQLite`), `small` (`balanced`) achieved exact transcription; `hinglish-swift` split/misspelled several technical acronyms due to `whisper-base` capacity.
- On `hi` mode, `hinglish-swift` outputs **native Roman script directly** (no Devanagari/Urdu) with ~3× faster latency and ~2.4× lower peak RAM than `small`.
