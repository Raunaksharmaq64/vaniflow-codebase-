# VaaniFlow — Phase 7.2 Performance Comparison

**Date:** 2026-12-30  
**Method:** Actual `vite build` output measurements (`desktop/dist/assets/`).

## Frontend Bundle Comparison (Before vs. After Phase 7.2)

| Chunk | Before (Pre-7.2 Build) | After (Phase 7.2 Build) | Delta |
|---|---|---|---|
| App entry (`index`/`main` JS) | `57.40 kB` (`16.84 kB` gz) | `59.20 kB` (`17.29 kB` gz) | `+1.80 kB` (`+0.45 kB` gz) |
| `AboutPage` (lazy-loaded) | — | `4.40 kB` (`1.33 kB` gz) | New lazy chunk |
| `widget` (`widget.html` JS) | `2.64 kB` (`1.15 kB` gz) | `3.91 kB` (`1.37 kB` gz) | `+1.27 kB` (`+0.22 kB` gz) |
| `SettingsPage` (lazy) | `11.30 kB` (`3.26 kB` gz) | `12.07 kB` (`3.39 kB` gz) | `+0.77 kB` (`+0.13 kB` gz) |
| `react-vendor` | `142.77 kB` (`45.71 kB` gz) | `142.77 kB` (`45.71 kB` gz) | `0` |
| `motion-vendor` | `153.76 kB` (`54.47 kB` gz) | `153.76 kB` (`54.47 kB` gz) | `0` |
| `three-vendor` (lazy) | `537.13 kB` (`133.49 kB` gz) | `537.13 kB` (`133.49 kB` gz) | `0` |
| Vite build time | `9.53s` | `8.25s` | `-1.28s` |
| New dependencies added | — | **`0`** | `0` |

## Unverified Runtime Measurements (Requires Interactive Launch)

- Combined Tauri + WebView2 + Python idle RAM/CPU
- Widget appearance latency & recording interaction latency
- Real target-app insertion latency
