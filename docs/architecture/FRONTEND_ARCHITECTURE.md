# VaaniFlow — Frontend & Performance Architecture

## 1. Module Organization (`desktop/src/`)

- `app/` — Runtime config (`APP_CONFIG`)
- `components/` — Reusable UI primitives (`ui.tsx`, `BrandMark.tsx`, `ErrorBoundary.tsx`)
- `graphics/`
  - `scenes/VaaniSculpture3D.tsx` — Raw Three.js acoustic resonator scene
  - `fallbacks/VaaniSculptureFallback.tsx` — Zero-WebGL precision SVG fallback
  - `quality/graphicsQuality.ts` — Capability detection, tier presets, hysteresis step-down, persistence
  - `VaaniSculpture.tsx` — Lazy boundary & runtime downgrade controller
- `hooks/useGraphicsQuality.ts` — Local persisted graphics preference hook
- `layouts/AppLayout.tsx` — Desktop collapsible sidebar + mobile slide-over drawer + prefetch hooks
- `pages/` — `DashboardPage` (critical eager route) + lazy-loaded `HistoryPage`, `DictionaryPage`, `ModesPage`, `SettingsPage`, `SystemHealthPage`
- `services/apiClient.ts` — Typed, timeout-bounded, loopback FastAPI client
- `styles/index.css` — Centralized Tailwind v4 `@theme inline` tokens (dark & light)

## 2. Code Splitting & Chunking (`vite.config.ts`)

| Chunk | Size (Raw) | Size (Gzip) | Loading Strategy |
|---|---|---|---|
| `index.js` (app shell + Dashboard) | `31.71 kB` | `9.55 kB` | Critical eager |
| `react-vendor.js` | `142.77 kB` | `45.71 kB` | Critical eager |
| `motion-vendor.js` | `153.76 kB` | `54.47 kB` | Critical eager |
| `icons-vendor.js` | `13.68 kB` | `3.19 kB` | Critical eager |
| `index.css` | `37.39 kB` | `10.31 kB` | Critical eager |
| `HistoryPage.js` | `0.59 kB` | `0.37 kB` | Lazy + hover/focus prefetch |
| `DictionaryPage.js` | `0.65 kB` | `0.40 kB` | Lazy + hover/focus prefetch |
| `ModesPage.js` | `1.83 kB` | `0.85 kB` | Lazy + hover/focus prefetch |
| `SystemHealthPage.js` | `2.80 kB` | `1.12 kB` | Lazy + hover/focus prefetch |
| `SettingsPage.js` | `6.64 kB` | `1.94 kB` | Lazy + hover/focus prefetch |
| `VaaniSculpture3D.js` | `6.07 kB` | `2.61 kB` | Lazy (only when WebGL enabled) |
| `three-vendor.js` | `537.13 kB` | `133.49 kB` | Lazy (isolated from startup bundle) |

- **Total critical initial JS:** **`112.92 kB` gzipped** (target: `< 200 kB` — **PASS**).
- **Total critical initial CSS:** **`10.31 kB` gzipped** (target: `< 40 kB` — **PASS**).
- **Save-Data respected:** Hover/focus route prefetching skips automatically when `navigator.connection?.saveData` is `true`.
