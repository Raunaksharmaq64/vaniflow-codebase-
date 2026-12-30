# VaaniFlow — Floating Widget Animation Architecture (Phase 7.3)

## 1. Audio Amplitude Data Flow

```mermaid
flowchart LR
    Mic["Existing Microphone Capture\n(BrowserAudioCaptureAdapter)"] --> Ref["audioLevelRef.current.rms\n(Zero React re-renders)"]
    Ref -- "Throttled 25 Hz (40 ms)\nscalar { rms } only" --> Event["vaaniflow://widget-amplitude"]
    Event --> Smoother["amplitudeSmoothing.ts\nSilence gate 0.015 · Attack 0.65 · Release 0.18"]
    Smoother --> Canvas["Canvas 2D (98×24px, 28 bars)\nCapped ~30 FPS · Stops when not recording"]
```

## 2. Design & Performance Guarantees

- **Zero raw PCM over IPC:** Only a single scalar float (`rms`, `0..1`) is emitted at ~25 Hz while `recorder.state === 'RECORDING'`.
- **Zero Three.js in widget:** Dedicated `widget.html` bundle stays ultra-lightweight (`< 5 kB` JS).
- **Zero duplicate microphone stream:** Reuses the existing main-session capture adapter.
- **Immediate suspension:** Both the 40 ms emitter timer and `requestAnimationFrame` loop cancel immediately when recording stops, cancels, or fails.
- **Reduced motion:** Honors `prefers-reduced-motion: reduce` by rendering a static frame instead of looping `requestAnimationFrame`.
- **Authoritative state:** Widget never displays `done` / insertion confirmation unless native insertion actually succeeds.
