# VaaniFlow — Phase 6 Performance Report

**Date:** 2026-12-30  
**Hardware:** Windows 11, AMD Ryzen 5 (4C/8T), `7.28 GB` RAM total, CPU-only INT8 (`cpu_threads=4`)

## 1. Isolated ASR Model Memory & Latency (Measured)

| Model | Disk Size | Cold Load | Base RSS | Loaded RSS | Post-Inf RSS | Peak RSS | Warm Latency (en_tech) |
|---|---|---|---|---|---|---|---|
| `tiny` | `74.6 MB` | `729.2 ms` | `20.0 MB` | `111.1 MB` | `158.6 MB` | `227.5 MB` | `564.6 ms` (`RTF 0.082`) |
| `base` | `141.0 MB` | `720.9 ms` | `19.6 MB` | `146.4 MB` | `194.1 MB` | `315.4 MB` | `1089.0 ms` (`RTF 0.159`) |
| `small` | `463.7 MB` | `1547.6 ms` | `20.0 MB` | `314.6 MB` | `359.1 MB` | `691.7 MB` | `3192.7 ms` (`RTF 0.468`) |
| `hinglish-swift` | `77.7 MB` | `265.9 ms` | `49.8 MB` | `145.6 MB` | `193.4 MB` | `288.9 MB` | `1088.6 ms` |

*Combined desktop (Tauri + WebView2 + Python) RSS/CPU requires live interactive GUI launch and is recorded as `NOT RUN` (not fabricated).*

## 2. Frontend Bundle Efficiency (`desktop/dist`)

- Total `dist/`: **`1.5 MB`** (includes locally bundled WOFF2 fonts — zero CDN requests)
- Floating recording widget (`widget.js`): **`3.37 kB` (`1.29 kB` gz)** — zero Three.js, zero dashboard bloat
- Critical main chunk (`main.js`): **`66.04 kB` (`18.67 kB` gz)**
- Lazy-loaded Three.js (`three-vendor`): **`537.13 kB` (`133.49 kB` gz)** — never loaded inside the floating widget

## 3. Stress & Bounded Memory Check (Measured)

- **50 consecutive silence jobs (`max_tracked_jobs=20`):** `ok=True`, tracked capped at `20`, `529.3 ms` total.
- **20 rapid submit+cancel sequences (`max_queue_size=4`):** `ok=True`, `16` handled cleanly, `4` safely backpressured (`QueueFullError` → HTTP `429`).
- **10 model switch cycles (`tiny → base → hinglish-swift`):** `ok=True`, `4340.3 ms`, RSS `22.4 MB` before → `57.5 MB` after unload (`+35.1 MB` CTranslate2 allocator warmup, zero runaway multi-model leak).
