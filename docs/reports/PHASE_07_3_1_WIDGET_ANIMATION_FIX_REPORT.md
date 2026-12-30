# VaaniFlow — Phase 7.3.1 Native Widget Animation Fix Report

**Date:** 2026-12-30  
**Status:** **Root Causes Fixed & Verified via Automated Regression — Interactive Physical Microphone Verification Required**

## 1. Confirmed Root Causes

Tracing `Microphone → BrowserAudioCaptureAdapter → useVoiceRecorder.audioLevelRef → App.tsx → Tauri event IPC → WidgetApp.tsx → amplitudeSmoothing.ts → Canvas 2D` identified four concrete issues causing invisible or suppressed waveform motion:

1. **Silence gate too high & weak linear scaling (`desktop/src/audio/amplitudeSmoothing.ts`):**
   - `captureAdapter.ts` disables WebRTC `autoGainControl` (`autoGainControl: false`) for clean ASR accuracy. Typical unboosted laptop microphones produce `0.006–0.06` RMS during normal speech.
   - The previous silence gate (`0.015`) dropped quiet/normal speech completely to `0`, and the linear `rms * 3.2` scaling barely moved bars at `0.03` RMS.
   - **Fix:** Lowered `SILENCE_THRESHOLD` to `0.004`, added perceptual power-curve scaling `normalizeSpeechAmplitude(rms) = Math.pow((rms - 0.004) / 0.18, 0.6)`, tuned attack/release (`0.72` / `0.22`), and raised resting bar floor from `0.12` to `0.16` so all 28 bars remain visibly crisp during silence and respond distinctly to quiet, normal, and loud speech.

2. **`prefers-reduced-motion` froze the widget after 1 blank frame (`desktop/src/WidgetApp.tsx`):**
   - Previously, if Windows *Animation effects* / `prefers-reduced-motion: reduce` was enabled, `draw()` did not re-schedule `requestAnimationFrame` after frame 1, freezing all bars at the empty initial buffer.
   - **Fix:** Preserved reduced-motion courtesy by stepping down to a calm `10 Hz` (`100 ms`) amplitude meter instead of freezing completely.

3. **Missing HiDPI `devicePixelRatio` Canvas scaling (`desktop/src/WidgetApp.tsx`):**
   - The Canvas element used fixed `width={98} height={24}` without scaling the backing store by `window.devicePixelRatio`, causing blurry/faint thin bars on 125%–150% Windows DPI displays.
   - **Fix:** Explicitly scaled backing store (`CANVAS_CSS_W = 104`, `CANVAS_CSS_H = 24`, DPR capped at `2`), applied `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`, and increased bar contrast (`globalAlpha = 0.45 + 0.55 * level`).

4. **Broadcast IPC & async listener cleanup (`desktop/src/App.tsx`, `desktop/src/WidgetApp.tsx`):**
   - Changed `emit('vaaniflow://widget-amplitude', ...)` to targeted `emitTo('widget', 'vaaniflow://widget-amplitude', ...)` so only the floating widget WebView receives ~25 Hz scalar RMS updates (zero raw PCM transmitted).
   - Added a `disposed` cancellation flag inside `WidgetApp`'s async `listen()` setup to prevent orphaned listeners on rapid unmount/remount.

## 2. Exact Files Modified

- `desktop/src/audio/amplitudeSmoothing.ts`
- `desktop/src/WidgetApp.tsx`
- `desktop/src/App.tsx`
- `desktop/tests/Phase73Polish.test.tsx`

## 3. Verification Results

| Check | Command | Result | Exit Code |
|---|---|---|---|
| Frontend TypeScript | `npm run typecheck` | **PASS** — `0` errors | `0` |
| Frontend ESLint | `npm run lint` | **PASS** — `0` errors, `0` warnings | `0` |
| Frontend Vitest | `npm run test` | **PASS** — **16/16 passed** (3 files, incl. quiet/normal/loud RMS curve assertions) | `0` |
| Frontend Vite Build | `npm run build` | **PASS** — `widget-Bi3onjhB.js` (`4.95 kB` / `2.01 kB` gz), `amplitudeSmoothing-B2PhMqAT.js` (`0.62 kB`) | `0` |
| Rust Build | `cargo build -j 2` | **PASS** — `D:\DevCache\vaaniflow-target\debug\vaaniflow-desktop.exe` (`13.17 MB`) | `0` |
| Rust Unit Tests | `cargo test --lib -j 2` | **PASS** — **6/6 passed** | `0` |

*Note:* The debug executable timestamp remained `2026-12-30 14:47:25` because Tauri dev mode loads frontend assets live from `devUrl` (`http://127.0.0.1:1420`) rather than re-embedding `dist/` into the debug binary. Run `npm run tauri build` (or re-run `& ".\Start VaaniFlow.bat"` in dev mode) when packaging final installers after user confirmation.

## 4. Remaining Limitations & User Verification Steps

- Live physical microphone speech tests (quiet, normal, loud, silence), 20 consecutive native widget sessions, and Task Manager CPU/RAM checks require interactive user verification:
  1. Launch `& ".\Start VaaniFlow.bat"`.
  2. Trigger `Ctrl+Shift+Space` and speak quietly, normally, and loudly into the microphone.
  3. Confirm all 28 waveform bars are visibly crisp in the `340×56px` capsule, react smoothly to real speech, calm down during silence, transition cleanly to **Transcribing…**, show the checkmark on completion, and hide automatically.
  4. Verify target app focus preservation and zero duplicate text insertion.
- Installers were **not** rebuilt pending your confirmation that the live animation works.
