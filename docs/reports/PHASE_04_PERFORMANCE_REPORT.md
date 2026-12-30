# VaaniFlow — Phase 4 Performance Report

**Date:** 2026-12-30  
**Hardware:** Windows 11, AMD Ryzen 5 (4 cores / 8 logical), `7.28 GB` RAM total (`1.32 GB` free before test)  
**Inference Configuration:** Faster Whisper CPU INT8 (`cpu_threads=4`, single-model residency, `local_files_only=True`)  
**Storage:** `D:\VaaniFlowData\models` (`215.61 GB` free before downloads; `C:` untouched at `14.69 GB` free)

---

## 1. Isolated Process RSS Memory & Cold Load Latency

Measured in isolated Python child processes using Win32 `GetProcessMemoryInfo` (single sample `en_tech_zira.wav`, `balanced` profile, `enhance=True`):

| Model | Disk Size | Cold Load | Base RSS | Loaded RSS | Model Delta | Post-Inf RSS | Peak RSS |
|---|---|---|---|---|---|---|---|
| `tiny` | `74.6 MB` | `729.2 ms` | `20.0 MB` | `111.1 MB` | `+91.1 MB` | `158.6 MB` | `227.5 MB` |
| `base` | `141.0 MB` | `720.9 ms` | `19.6 MB` | `146.4 MB` | `+126.8 MB` | `194.1 MB` | `315.4 MB` |
| `small` | `463.7 MB` | `1547.6 ms` | `20.0 MB` | `314.6 MB` | `+294.6 MB` | `359.1 MB` | `691.7 MB` |

Warm model load (already resident): **`0.5 ms`** for all three models.

---

## 2. Inference Latency & Real-Time Factor (10-sample suite)

| Model | `fast` (`beam=1`) | `balanced` (`beam=3`) | `accuracy` (`beam=5`) |
|---|---|---|---|
| `tiny` | `558.9–564.8 ms` (`RTF 0.082`) | `562.3–564.6 ms` (`RTF 0.082`) | `582.2–591.5 ms` (`RTF 0.085–0.087`) |
| `base` | `1013.8–1020.8 ms` (`RTF 0.149–0.150`) | `1081.6–1089.0 ms` (`RTF 0.158–0.159`) | `1114.2–1137.9 ms` (`RTF 0.163–0.166`) |
| `small` | `3002.1–3029.6 ms` (`RTF 0.441–0.444`) | `3192.7–3277.0 ms` (`RTF 0.468–0.481`) | `3254.1–3931.4 ms` (`RTF 0.476–0.574`) |

---

## 3. Resource Protection Compliance

- **Single-model residency:** Enforced in `FasterWhisperEngine` (`_unload_locked()` before loading any new model).
- **Idle auto-unload:** Configurable (`idle_unload_seconds=300`).
- **Bounded queue:** `TranscriptionJobManager` caps queue at `4` jobs (`429` backpressure).
- **Storage discipline:** All 3 models (`~679 MB` total) stored on `D:\VaaniFlowData\models`; Hugging Face cache directed to `D:\DevCache\hf`.
- **No concurrent heavy compilation & inference:** Rust tests/clippy ran strictly after benchmark exit.
