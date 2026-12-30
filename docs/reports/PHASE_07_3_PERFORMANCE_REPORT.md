# VaaniFlow — Phase 7.3 Performance Report

**Date:** 2026-12-30  
**Method:** Actual `vite build` output measurements (`desktop/dist/assets/`).

| Chunk | Phase 7.2 | Phase 7.3 | Delta |
|---|---|---|---|
| `main` JS | `59.20 kB` (`17.29 kB` gz) | `59.65 kB` (`17.42 kB` gz) | `+0.45 kB` (`+0.13 kB` gz) |
| `widget` JS | `3.91 kB` (`1.37 kB` gz) | `4.70 kB` (`1.89 kB` gz) | `+0.79 kB` (`+0.52 kB` gz) |
| `amplitudeSmoothing` | — | `0.54 kB` (`0.36 kB` gz) | Shared helper |
| `AboutPage` (lazy, incl. offline legal docs) | `4.40 kB` (`1.33 kB` gz) | `13.85 kB` (`4.49 kB` gz) | `+9.45 kB` (`+3.16 kB` gz, lazy) |
| `three-vendor` (lazy) | `537.13 kB` (`133.49 kB` gz) | `537.13 kB` (`133.49 kB` gz) | `0` |
| New dependencies added | `0` | **`0`** | `0` |

## Runtime Measurements Status
- Live Task Manager combined RAM/CPU, 20-session interactive widget loop, and real latency percentiles: **`NOT RUN`** (require interactive native desktop session with physical microphone).
