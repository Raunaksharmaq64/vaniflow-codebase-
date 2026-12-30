# VaaniFlow — Design System

This document defines the permanent, reusable visual design system for **VaaniFlow** across desktop (Phase 1+) and future web/mobile surfaces.

## 1. Design Philosophy

VaaniFlow is precision desktop productivity software built for multilingual (English, Hindi, Hinglish) voice dictation and refinement.

- **Solid surfaces, restrained contrast:** Default to crisp solid backgrounds and subtle 1 px hairline borders rather than gradients, glow, blur, or heavy drop shadows.
- **Purposeful hierarchy:** One clear primary action per view, balanced whitespace, aligned grids, and compact desktop-native density.
- **Honest states:** Empty states, unavailable features, and disconnected states clearly communicate reality without fabricated metrics or simulated waveforms.
- **Original identity:** Inspired by the discipline of world-class productivity software (Apple, Linear, Raycast) without copying their branding, assets, or layouts.

### Explicitly Avoided Patterns
- Generic AI gradients, neon accents, glowing borders, or excessive glassmorphism.
- Emoji used as UI icons (use `lucide-react` strokes with consistent sizing).
- Oversized marketing hero banners inside functional workspace screens.
- Excessively rounded containers (`border-radius > 12px` for cards/panels).
- Decorative animations or repetitive card soup without information value.
- Hardcoded ad-hoc hex colors inside components.

## 2. Architecture & Token Layers

Design tokens live centrally in `desktop/src/styles/index.css` using CSS custom properties mapped into Tailwind CSS v4 `@theme inline`:

1. **Surface tokens** — `--vf-bg`, `--vf-surface`, `--vf-surface-elevated`, `--vf-surface-hover`, `--vf-border`, `--vf-border-strong`.
2. **Text tokens** — `--vf-text-primary`, `--vf-text-secondary`, `--vf-text-muted`, `--vf-text-disabled`.
3. **Brand accent tokens** — `--vf-accent`, `--vf-accent-fill`, `--vf-accent-fill-hover`, `--vf-accent-soft`, `--vf-accent-text`.
4. **Semantic status tokens** — `success`, `warning`, `error`, `info`, `recording`, `processing`, `offline`, each with foreground, soft background, and border variants.
5. **Typography tokens** — `--font-display`, `--font-sans`, `--font-mono`.
6. **Spacing & radius scale** — 4 px base grid; control radius `6px`, card/panel radius `10px`, modal/floating widget radius `12px`, badge/pill radius `9999px` (sparingly for status indicators).

## 3. Shared Cross-Platform Token Strategy

Future targets (Android app, Android keyboard, iOS companion, iOS keyboard extension, web account dashboard) MUST derive their palettes, type hierarchy, and semantic status meanings from the same canonical token names documented here while respecting native platform controls, safe areas, and touch-target minimums.

- Do **not** port desktop sidebar/table layouts into mobile keyboard extensions.
- Mobile and web implementations are deferred to later roadmap phases.

## 4. Document Index

- [COLOR_AND_TYPOGRAPHY.md](./COLOR_AND_TYPOGRAPHY.md) — Exact hex values, WCAG contrast ratios, font stack, and type scale.
- [MOTION_GUIDELINES.md](./MOTION_GUIDELINES.md) — Motion timing, reduced-motion contract, and Three.js policy.
- [DESKTOP_UX_GUIDELINES.md](./DESKTOP_UX_GUIDELINES.md) — Windowing, keyboard-first navigation, tray behavior, and floating widget spec.
- [ACCESSIBILITY_GUIDELINES.md](./ACCESSIBILITY_GUIDELINES.md) — WCAG 2.2 AA rules, focus states, ARIA patterns, and Hindi text handling.
- [COMPONENT_LIBRARY.md](./COMPONENT_LIBRARY.md) — Primitive components, variants, usage rules, and empty/error states.
