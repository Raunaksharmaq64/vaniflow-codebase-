# VaaniFlow — Three.js & WebGL Graphics Architecture

## 1. Visual Language: Acoustic Resonator (`VaaniSculpture3D`)

VaaniFlow uses **raw `three`** directly (zero React Three Fiber / Drei overhead or React 18 peer-dependency bloat) to render an original, precision-machined **anodized harmonic resonator**:

- Outer radial dial ring (`TorusGeometry`) + **instanced radial tick marks** (`InstancedMesh` — single draw call).
- Articulated middle brushed-metal gimbal ring and inner brand-accent ring.
- Matte central acoustic puck (`CylinderGeometry`).
- Floating 3-bar VaaniFlow `BrandMark` acoustic core (`CapsuleGeometry`), echoing the exact 2D brand mark in 3D space.
- Studio three-point lighting (ambient + directional key + subtle rim light). Zero neon bloom, zero particle clouds, zero flashy shaders.
- **Honest status:** Represents an interactive product sculpture (`STANDBY`), **not** fake microphone telemetry.

## 2. Lifecycle, Fallback & Performance Engineering

- **Lazy loading:** `VaaniSculpture.tsx` wraps `VaaniSculpture3D.tsx` inside `React.lazy()` + `Suspense`. `three-vendor` (`133.49 kB` gzip) is **never downloaded or parsed** when graphics quality is `disabled` or WebGL is unsupported.
- **Adaptive Quality Tiers (`src/graphics/quality/graphicsQuality.ts`):**
  - `high` — DPR cap `1.75`, 96 ring segments, 48 ticks, AA on
  - `balanced` — DPR cap `1.25`, 64 ring segments, 36 ticks, AA on (default on 8 GB / 4–6 core machines)
  - `low` — DPR cap `1.0`, 40 ring segments, 24 ticks, AA off, ~30 FPS cap
  - `disabled` — Static precision SVG (`VaaniSculptureFallback.tsx`), zero WebGL
- **Hysteresis step-down:** Monitors frame delta; steps down quality only after 20 sustained slow frames (`> 52 ms`) — never oscillates.
- **Visibility-aware suspension:** Pauses `requestAnimationFrame` via `IntersectionObserver` AND `document.visibilitychange`.
- **Reduced motion:** Renders a single static composed frame when `prefers-reduced-motion: reduce` is active.
- **WebGL context loss/restore:** Gracefully switches to `VaaniSculptureFallback` on `webglcontextlost` and restores on `webglcontextrestored`.
- **Explicit disposal:** Calls `.dispose()` on every geometry, material, and `WebGLRenderer`, disconnects observers, and removes all DOM listeners on unmount.
