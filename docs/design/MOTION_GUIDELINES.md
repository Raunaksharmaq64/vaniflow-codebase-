# VaaniFlow — Motion & 3D Graphics Guidelines

## 1. Motion Library Choice

VaaniFlow uses **`framer-motion`** exclusively for React view/component transitions, spring physics, and layout indicators (`layoutId`), paired with lightweight **CSS transitions** for simple hover/focus micro-interactions. Overlapping libraries (such as GSAP + Framer Motion simultaneously) are avoided unless a concrete, documented requirement emerges.

## 2. Timing & Easing Standards

| Category | Duration | Curve / Spring | Use Cases |
|---|---|---|---|
| Micro-interactions | `120–160ms` | `cubic-bezier(0.2, 0, 0, 1)` | Button press, hover background, focus border, tooltip reveal |
| Component transitions | `180–260ms` | Spring (`stiffness: 420, damping: 34`) or ease-out | Active nav pill (`layoutId`), sidebar collapse/expand, dropdowns, toasts, modals |
| Page transitions | `220–320ms` | `[0.22, 1, 0.36, 1]` | View enter/exit opacity + subtle `y: 6 -> 0` shift |

## 3. Non-Negotiable Motion Rules

1. **Never block interaction:** Buttons, links, and navigation remain immediately clickable during transitions.
2. **Reduced motion support:** Wrap the app root in `<MotionConfig reducedMotion="user">` and include a `@media (prefers-reduced-motion: reduce)` CSS rule disabling non-essential transitions and transforms.
3. **Animate GPU-friendly properties only:** Prefer `transform` and `opacity`. Avoid animating `height`, `width`, `top`, `left`, or `filter: blur()` on large surfaces.
4. **Pause when hidden:** Stop ambient loops or canvas updates when `document.visibilityState === 'hidden'` or the window is minimized to the system tray.
5. **No fake live telemetry:** Never animate a waveform as if it were live microphone input when audio capture is inactive.

## 4. Phase 1 Motion Implementations

- Smooth sidebar collapse/expand toggle with accessible `aria-expanded` state and width transition.
- Shared-element `layoutId` active navigation indicator rail.
- Crisp page transition via `AnimatePresence mode="wait"` on route changes (no jarring hard swaps).
- Subtle status toast and inline alert entrance/exit transitions.
- Keyboard-accessible tooltip labels when the sidebar is collapsed.

## 5. Three.js & 3D Graphics Policy (Deferred in Phase 1)

**Phase 1 Decision: Three.js is intentionally deferred and NOT bundled in Phase 1.**

Rationale:
- Phase 1 contains no live microphone capture, VAD, or real audio streams (`recording_available: false`).
- Bundling `three` / `@react-three/fiber` before an interactive audio-reactive view exists would inflate startup bundle size and memory footprint on the target hardware (AMD Ryzen 5, 8 GB RAM, no dedicated GPU) without delivering functional value.

### Requirements When Introduced (Phase 2+)
When the real audio pipeline and floating voice recording widget are implemented:
1. **Lazy-load only:** Import Three.js via `React.lazy()` / dynamic `import()` strictly when the orb or onboarding view is opened.
2. **Restrained visual language:** Solid matte/satin materials and soft directional lighting — no excessive particle clouds, neon bloom, or heavy post-processing.
3. **Explicit GPU lifecycle:** Call `.dispose()` on geometries, materials, textures, and renderers on unmount.
4. **Pause while hidden/idle:** Stop `requestAnimationFrame` whenever hidden or in the system tray.
5. **Pixel ratio cap:** Clamp `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`.
6. **Lightweight fallback:** Provide a 2D `<canvas>` or pure SVG/CSS fallback when WebGL is unavailable, context is lost, or `prefers-reduced-motion: reduce` is active.
