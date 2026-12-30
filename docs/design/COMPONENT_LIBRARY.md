# VaaniFlow — Component Library

Reusable UI primitives live in `desktop/src/components/` and consume semantic CSS variables exclusively.

## 1. Core Primitives (`desktop/src/components/ui.tsx`)

### `Panel` (formerly `Card`)
- Solid `--vf-surface` background with `1px` `--vf-border` hairline and `10px` radius.
- Optional `title`, `subtitle`, and right-aligned `action` slot.
- Variants: `default`, `elevated`, `flush` (no body padding, ideal for hairline-divided lists/tables).

### `Button`
- Sizes: `sm`, `md`.
- Variants:
  - `primary` — solid `--vf-accent-fill` with white text (≥ 4.5:1 verified in both dark & light themes).
  - `secondary` — solid `--vf-surface-elevated` with `--vf-border-strong` border.
  - `ghost` — transparent until hover (`--vf-surface-hover`).
  - `danger` — semantic error styling for destructive actions.
- Supports `loading` spinner (`Loader2`), leading icon, `disabled` state, and full keyboard focus ring.

### `Badge`
- Semantic tones: `neutral`, `success`, `warning`, `error`, `info`, `accent`, `recording`, `processing`, `offline`.
- Compact pill with soft background, matching hairline border, `11px` medium label, and optional dot or icon.

### `Kbd`
- Monospace (`JetBrains Mono`) keyboard shortcut cap rendered on `--vf-surface-elevated` with crisp border and bottom inset bevel.

### `EmptyState`
- Centered, calm layout with muted icon container, clear heading, concise explanation (honest Phase 1 context), and optional action slot.

### `InlineAlert`
- Tones: `success`, `warning`, `error`, `info`.
- Automatic ARIA role (`role="status"` for success/info, `role="alert"` for warning/error) with Lucide icon and crisp dismiss option if needed.

### `ToggleSwitch`
- Accessible button-or-checkbox switch control (`role="switch"` / `aria-checked`) with crisp thumb slide animation and high-contrast focus ring.

### `BrandMark` (`desktop/src/components/BrandMark.tsx`)
- Original VaaniFlow geometric mark: minimal acoustic wave glyph crafted in crisp SVG (solid brand fill, no generic gradient blobs or neon glows).

### `PageHeader`
- Consistent top-of-page hierarchy with Geist Sans `20px` title, concise subtitle, and right-aligned status badges or primary action.

## 2. Usage Guidelines

- Do **not** recreate ad-hoc button, badge, or panel classes inside pages — compose from `ui.tsx`.
- Prefer hairline-divided rows (`Panel variant="flush"`) for structured lists over nested bordered cards.
- Reserve `Button variant="primary"` for the single most important action on a view or form group.
