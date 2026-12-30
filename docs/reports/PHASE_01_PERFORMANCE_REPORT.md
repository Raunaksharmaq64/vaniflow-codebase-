# VaaniFlow — Phase 1 Performance Report

**Date:** 2026-12-30  
**Target Hardware:** Windows 11 Home (10.0.26300), AMD Ryzen 5 class, `7.28 GB` RAM total (`0.86–1.13 GB` free during measurements), `23.8 GB` free on `C:`.

## 1. Measured Backend Performance (FastAPI + Uvicorn)

Methodology: Isolated temporary `VAANIFLOW_DATA_DIR`, bound to `127.0.0.1:18765` / `18766`, measured cold launch to first `GET /health` HTTP `200`, then measured combined parent launcher + child worker + `conhost` `WorkingSet64` and CPU delta across a `3 s` idle window.

| Metric | Measured Value | Notes |
|---|---|---|
| Cold startup (first run) | `2341 ms` | Includes first-time Python import cache |
| Warm startup (second run) | `1516 ms` | Local SQLite migration already ready |
| Launcher stub (`python.exe` venv shim) | `4.04 MB` | Working set |
| FastAPI/Uvicorn worker (`python.exe`) | `50.25 MB` | Working set |
| Console host (`conhost.exe`) | `9.93 MB` | Working set |
| **Combined backend idle RAM** | **`64.23 MB`** | Parent + child + conhost |
| **Combined backend idle CPU (3 s avg)** | **`0.52%`** | Nearly zero idle usage |

## 2. Frontend Production Bundle & Asset Sizes (`desktop/dist/`)

| Asset Category | Uncompressed | Gzipped (JS/CSS) |
|---|---|---|
| JavaScript (`index-ChwicyuM.js`) | `344.94 KiB` (`353.30 kB`) | `115.49 kB` |
| CSS (`index-uM3U9hoa.css`) | `33.34 KiB` (`34.68 kB`) | `9.71 kB` |
| Locally bundled fonts (`.woff2` total) | `568.75 KiB` | Already WOFF2 compressed |
| **Total `dist/assets/`** | **`947.02 KiB`** | Offline-safe, zero CDN requests |

*Optimization note:* `@fontsource-variable/inter` and `@fontsource-variable/jetbrains-mono` emit per-script `.woff2` files (Latin, Devanagari, plus unused Cyrillic/Greek/Vietnamese subsets which browsers skip downloading via `unicode-range`). Bundle footprint remains under `1 MB` total with Three.js intentionally deferred to Phase 2.

## 3. Native Desktop Metrics (Blocked)

| Metric | Status |
|---|---|
| Native Tauri cold / warm startup | **BLOCKED** (Rust/MSVC/Windows SDK missing) |
| Native desktop + tray idle RAM / CPU | **BLOCKED** (Rust/MSVC/Windows SDK missing) |
| Native `.exe` binary size | **BLOCKED** (Rust/MSVC/Windows SDK missing) |
