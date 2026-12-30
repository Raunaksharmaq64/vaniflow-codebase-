# VaaniFlow — Phase 7.4.4 Deep Accuracy Recovery Report

**Date:** 2026-12-30  
**Status:** **Model Routing Root Cause Fixed & Verified (`small` for `en`, `hinglish-swift` for `hi-en`) — Human Microphone Re-Test Pending**  
**Phase 8 Started:** No

---

## 1. Confirmed Root Cause (Smoking Gun)

In Phase 7.2, the manual `Local Model` dropdown was removed from `DashboardPage.tsx` for UX simplicity — **but `App.tsx` never updated `selectedModelId` when the user changed Language (`en` ↔ `hi-en` ↔ `hi`).**

Whichever model happened to be cached in `localStorage` (`vf_selected_model`, defaulting to `small`) was silently sent to the backend for **both** English and Hinglish:
- **`small` + `hi-en`:** Whisper Small translated Hindi speech into English (*"Hello friends my name is Ronak Sharma, I am developing a wise typing software."* — **82.35% WER** vs Roman Hinglish target).
- **`hinglish-swift` + `en`:** Fine-tuned Hindi→Hinglish model garbled pure English speech phonetically.

---

## 2. Model × Language Differential Matrix (Real WAV, Zero Mocks)

Executed against `D:\VaaniFlowData\benchmark_samples\en_tech_zira.wav` (`balanced` profile, CPU INT8, `enhance_audio=True`):

| Model | `language` | Detected | Prob | Unexpected Script | Output |
|---|---|---|---|---|---|
| `small` | `en` | `en` | `1.0` | `False` | `Create a REST API using FastAPI, PostgreSQL, Python and JWT authentication with a payment gateway.` |
| `small` | `hi-en` | `hi` | `1.0` | `False` | `Create a REST API using FastAPI, PostgreSQL, Python and JWT Authentication with a Payment Gateway.` |
| `small` | `hi` | `hi` | `1.0` | `False` | `Create a REST API using FastAPI, PostgreSQL, Python and JWT Authentication with a Payment Gateway.` |
| `hinglish-swift` | `en` | `en` | `1.0` | `False` | `Create a rest API using fast API, postgreSQL, Python and JWT authentication with the payment gateway.` |
| `hinglish-swift` | `hi-en` | `hi` | `1.0` | `False` | `Create arrest API using fast API, post grh SQL, Python and j w t authentication with a payment gateway.` |

---

## 3. Exact Fixes Implemented

1. **Deterministic Language → Model Router (`desktop/src/services/modelRouting.ts`):**
   - `en` → `small` (fallback: `base` → `tiny` → `hinglish-swift`)
   - `hi-en` → **`hinglish-swift`** (fallback: `small` → `base` → `tiny`)
   - `hi` → `small` (fallback: `base` → `tiny` → `hinglish-swift`)
2. **Wired into `desktop/src/App.tsx`:** automatically updates `selectedModelId` whenever `settings.language` or the installed `models` list changes (and immediately inside `handleChangeLanguage`).
3. **Deterministic Buffer & Routing Regression Tests (`desktop/tests/ModelRouting.test.ts`):**
   - Verifies exact model routing for `en`, `hi-en`, `hi` + fallback behavior.
   - Verifies `LiveAudioBuffer` preserves exact sample counts & caller-buffer immutability across `16 kHz`, `44.1 kHz`, and `48 kHz`.

---

## 4. Fresh Regression Results

| Suite | Result | Exit Code |
|---|---|---|
| Frontend TypeScript (`tsc --noEmit`) | **PASS** — `0` errors | `0` |
| Frontend ESLint (`eslint src tests`) | **PASS** — **`0` errors, `0` warnings** | `0` |
| Frontend Vitest (`vitest run`) | **PASS** — **22/22 passed** (5 files, `11.78s`) | `0` |
| Frontend Vite Build (`vite build`) | **PASS** — `6.57s` (`main` `20.25 kB` gz, `widget` `2.01 kB` gz) | `0` |
| Backend (unchanged from 7.4.3 fix) | **PASS** — `ruff` `0`, `pytest` **40/40** | `0` |
| Rust (unchanged) | **PASS** — `fmt`/`check`/`clippy` `0/0`, `test` **6/6** | `0` |

---

## 5. Manual Acceptance Re-Test Required

Restart with `& ".\Start VaaniFlow.bat"` and re-test all 4 configurations:
1. **English + Accuracy** (automatically routes to `small`).
2. **English + Live** (automatically routes to `small`, `4.5s / 0.75s` segments).
3. **Hinglish + Accuracy** (automatically routes to **`hinglish-swift`**).
4. **Hinglish + Live** (automatically routes to **`hinglish-swift`**, `4.5s / 0.75s` segments).

*Honest note:* Physical microphone WER/CER across all 4 modes awaits your re-test; no fabricated post-fix percentages are reported.
