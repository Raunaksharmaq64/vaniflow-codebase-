# VaaniFlow — Accessibility Guidelines (WCAG 2.2 AA)

## 1. Color & Contrast

- All body text, buttons, active navigation items, and semantic badges must maintain **≥ 4.5:1** contrast ratio against their actual background surface.
- Large text (≥ 18 px regular or ≥ 14 px bold) and essential UI boundaries/icons must maintain **≥ 3:1** contrast ratio.
- Exact verified ratios are recorded in [COLOR_AND_TYPOGRAPHY.md](./COLOR_AND_TYPOGRAPHY.md).
- `--vf-text-muted` on dark surfaces (`4.06:1` on `#15171C`) is reserved for non-essential metadata and disabled labels, never primary body text or essential controls.

## 2. Non-Color Status Indicators

Never communicate state by color alone. Pair semantic hues with **text labels and/or distinct Lucide icons**:
- Connected → Green dot + `CheckCircle2`/label `Backend Connected`
- Disconnected → Rose dot + label `Backend Disconnected`
- Privacy Mode On → Accent tone + `ShieldCheck` icon + label `Privacy Mode On`
- Unavailable / Planned → Neutral/Warning tone + explicit phase label (`Planned (Phase 2)`)

## 3. Keyboard Navigation & Focus

- Use native semantic HTML elements (`<button>`, `<select>`, `<input>`, `<nav>`, `<main>`, `<header>`, `<section>`, `<dl>`, `<dt>`, `<dd>`).
- Active sidebar link sets `aria-current="page"`.
- Collapse toggle sets `aria-expanded` and `aria-label`.
- Every form control has an explicit `<label>` or `aria-label`.
- Visible `:focus-visible` outlines (`outline: 2px solid var(--vf-accent); outline-offset: 2px`) across dark and light themes.

## 4. Screen Readers & Live Regions

- Save confirmations use `role="status"` (`aria-live="polite"`).
- Errors and warnings use `role="alert"` (`aria-live="assertive"`).
- Decorative icons carry `aria-hidden="true"`.
- Icon-only buttons always include descriptive `aria-label` (and tooltip where helpful).

## 5. Reduced Motion

- Respect OS `prefers-reduced-motion: reduce` globally via Framer Motion's `<MotionConfig reducedMotion="user">` and CSS `@media (prefers-reduced-motion: reduce)`.
- All functionality, feedback, and state transitions must remain completely understandable with zero motion.

## 6. Multilingual / Devanagari Accessibility

- Bundle `Noto Sans Devanagari` locally so Hindi and Hinglish strings never fall back to missing glyph boxes (`□`).
- Maintain generous line height (`>= 1.5`) for mixed Hindi/English text so top/bottom vowel signs (matras) are never clipped.
- Use `lang="hi"` on Hindi-specific sample passages where applicable.
