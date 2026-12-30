# VaaniFlow — Design System (Phase 7.2)

**Status:** Active  
**Design Identity:** Original calm, desktop-native voice typing software inspired by the precision of Linear and Raycast — solid surfaces, 1px hairline borders, restrained accent usage, zero gradients, zero AI dashboard clutter.

## 1. Color Palette (Centralized CSS Tokens)

Defined in `desktop/src/styles/index.css` and mapped via Tailwind CSS v4 `@theme inline`.

### Dark Theme (Default)

| Role | Token | Hex |
|---|---|---|
| Application Background | `--vf-bg` | `#101114` |
| Sidebar | `--vf-sidebar` | `#16171B` |
| Primary Surface | `--vf-surface` | `#1D1F24` |
| Elevated Surface | `--vf-surface-elevated` | `#25272E` |
| Subtle Border | `--vf-border` | `#30323A` |
| Primary Accent | `--vf-accent` | `#7775F5` |
| Accent Hover | `--vf-accent-hover` | `#8B89FF` |
| Primary Text | `--vf-text-primary` | `#F4F4F5` |
| Secondary Text | `--vf-text-secondary` | `#A1A1AA` |
| Muted Text | `--vf-text-muted` | `#71717A` |
| Success | `--vf-success` | `#79C9A2` |
| Warning | `--vf-warning` | `#D8AD68` |
| Error | `--vf-error` | `#F08080` |

### Light Theme

| Role | Token | Hex |
|---|---|---|
| Application Background | `--vf-bg` | `#F7F7F8` |
| Sidebar | `--vf-sidebar` | `#EEEEF1` |
| Primary Surface | `--vf-surface` | `#FFFFFF` |
| Elevated Surface | `--vf-surface-elevated` | `#F2F2F5` |
| Subtle Border | `--vf-border` | `#DDDDE3` |
| Primary Accent | `--vf-accent` | `#5553D9` |
| Accent Hover | `--vf-accent-hover` | `#4543C7` |
| Primary Text | `--vf-text-primary` | `#18181B` |
| Secondary Text | `--vf-text-secondary` | `#62626D` |
| Muted Text | `--vf-text-muted` | `#71717A` |
| Success | `--vf-success` | `#237A52` |
| Warning | `--vf-warning` | `#98610F` |
| Error | `--vf-error` | `#B42318` |

## 2. Typography

All fonts are locally bundled (zero CDN requests):
- **Primary UI & Headings:** `Geist Sans`, fallback `Inter Variable`, `Noto Sans Devanagari`
- **Technical / Shortcuts / Timers:** `JetBrains Mono Variable` (`tabular-nums`)
- **Scale:**
  - Page heading: `24px` (`font-semibold`, tight tracking `-0.02em`)
  - Section heading: `15–16px` (`font-semibold`)
  - Standard UI text: `13–14px`
  - Supporting text: `12–13px`
  - Technical labels / shortcuts: `11–12px`

## 3. Spacing, Radii & Depth

- **Spacing grid:** `4px` increments
- **Corner radii:** `6px` (controls/inputs/buttons) to `12px` (dialogs/primary recording container)
- **Depth:** Solid tonal surface steps and `1px` hairline borders; no heavy drop shadows or glassmorphism everywhere.
- **Accent discipline:** Reserved for active recording/primary CTA, active nav indicator, and focus rings.

## 4. Accessibility

- WCAG 2.2 AA contrast targets (`≥ 4.5:1` normal text, `≥ 3:1` UI/large text).
- Visible `:focus-visible` ring on all interactive controls.
- Non-color indicators (text labels + icons) alongside semantic dots.
- `prefers-reduced-motion: reduce` respected globally.
