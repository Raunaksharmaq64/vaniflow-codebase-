# VaaniFlow — Phase 7.7 Before & After Benchmark Table

All values are strictly from actual measurements on AMD Ryzen 5 7520U (`4C/8T`, `7.28 GB` RAM, Windows 11 Home `10.0.26300`). Unmeasured items are marked explicitly as `PENDING` or `NOT RUN`.

| Metric | Baseline (Phase 7.6.2 / 7.7A) | Optimized / Final (Phase 7.7) | Change | Verification |
|---|---|---|---|---|
| Cold backend readiness | `2268 ms` | `2268 ms` (unchanged) | `0%` | Frozen sidecar smoke test |
| Warm startup | `NOT RUN` | `NOT RUN` | — | Pending manual check |
| Frozen backend idle RSS | `87.2 MB` | `87.2 MB` | `0%` | Phase 7.6.2 smoke test |
| Peak backend inference RSS | `393.9 MB` | `393.9 MB` | `0%` | Phase 7.6.2 smoke test |
| 30s DSP decode + enhance | `210.9 ms` (`enhance=133.9 ms`) | `210.9 ms` (NumPy `.tolist()` reverted at `185.9 ms`) | `0%` (regression avoided) | `phase77_baseline.py` / `phase77_stress.py` |
| English `small` (`7.09s`, `t=4`) | `3439.5 ms` (`RTF 0.485`) | `3439.5 ms` (`RTF 0.485`) | Kept optimal | Thread sweep (`t=1,2,4,6`) |
| Hinglish `hinglish-swift` (`7.09s`, `t=4`) | `1183.9 ms` (`RTF 0.167`) | `1183.9 ms` (`RTF 0.167`) | Kept optimal | Thread sweep (`t=1,2,4,6`) |
| Synthetic English avg WER (10 TTS) | `7.41%` (`0.00%` on 6/9 speech) | `7.41%` (`balanced` `beam=3`) | Kept optimal | Beats `accuracy` (`8.15%`) |
| Synthetic English avg CER (10 TTS) | `5.61%` | `5.61%` (`balanced` `beam=3`) | Kept optimal | Lowest CER of 3 profiles |
| Human Indian English WER | `PENDING` | `PENDING` | — | Requires 60-sample human dataset |
| Human Roman Hinglish WER | `PENDING` | `PENDING` | — | Requires 60-sample human dataset |
| Silence hallucination rate | `0%` (`0/5`) | `0%` (`0/5`) | `0` hallucinations | `silence_2s.wav` |
| 50-job stress + 40 switches | `PASS` (`0` failures, `157.4s`) | `PASS` (`0` failures, `157.4s`) | Verified stable | `phase77_stress.py` |
| Installed total size | `975.08 MB` | `975.08 MB` | `0%` | Includes `base` user model (`141 MB`) |
| Lite / Offline installer size | `78.93 MiB` / `552.66 MiB` | `78.93 MiB` / `552.66 MiB` | Preserved rollback | `dist/releases/v0.1.0/` |
| Automated tests | `77/77` | `77/77` | Verified clean | Backend `45/45`, Rust `10/10`, FE `22/22` |
| Prod `npm audit` | `0` vulnerabilities | `0` vulnerabilities | Clean | `npm audit --omit=dev` |
| 60-minute soak test | `NOT RUN` | `NOT RUN` | — | Pending |
