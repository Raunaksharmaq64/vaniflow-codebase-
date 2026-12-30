# VaaniFlow — Motion Guidelines (Phase 7.2)

## 1. Core Principles

Motion clarifies state changes and supports calm desktop productivity. It never slows down interaction, bounces excessively, or wastes CPU while idle.

## 2. Motion Tokens

| Interaction | Duration | Easing |
|---|---|---|
| Button press/feedback | `100–150ms` | `cubic-bezier(0.2, 0, 0, 1)` |
| Hover & focus | `120–180ms` | `ease-out` |
| Dropdown / menu | `150–200ms` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Navigation switch | `180–240ms` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Dialog enter/exit | `180–250ms` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Recording state transition | `200–300ms` | `ease-out` |

## 3. Implementation Rules

- Animate `transform` and `opacity` only (no layout-thrashing width/height/top/left animations where avoidable).
- Wrap the app in `<MotionConfig reducedMotion="user">` and honor `@media (prefers-reduced-motion: reduce)` globally in `desktop/src/styles/index.css`.
- Pause Three.js and waveform animation loops when minimized, hidden, or idle.
- Keep the floating native widget completely free of Three.js and heavy animation libraries.
