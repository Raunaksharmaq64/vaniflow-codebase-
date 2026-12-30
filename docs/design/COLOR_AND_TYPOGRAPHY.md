# VaaniFlow — Color & Typography Specification

All contrast ratios below were computed mathematically against WCAG 2.1 relative luminance formulas.

## 1. Dark Theme (Default)

| Token | Hex | Usage |
|---|---|---|
| `--vf-bg` | `#0C0D10` | Application canvas / window background |
| `--vf-surface` | `#15171C` | Sidebar, primary panels, cards |
| `--vf-surface-elevated` | `#1D2026` | Modals, popovers, inputs, active rows |
| `--vf-surface-hover` | `#232730` | Hover state for interactive surfaces |
| `--vf-border` | `#292C34` | Hairline dividers and card borders |
| `--vf-border-strong` | `#363A45` | Focused/hovered borders, secondary buttons |
| `--vf-text-primary` | `#F5F5F7` | Primary headings, body copy, labels |
| `--vf-text-secondary` | `#969BA8` | Supporting descriptions, table headers |
| `--vf-text-muted` | `#727887` | Non-essential metadata, icons, disabled labels |
| `--vf-accent` | `#7465ED` | Brand mark, focus rings, active indicators |
| `--vf-accent-fill` | `#6050DB` | Solid primary button fill (ensures ≥ 4.5:1 with white text) |
| `--vf-accent-fill-hover` | `#5242C9` | Primary button hover fill |
| `--vf-accent-text` | `#A59BF6` | Accent links & active nav text on dark surfaces |

### Dark Theme Semantic Tokens

| Semantic State | Text / Icon | Soft Background | Border |
|---|---|---|---|
| Success | `#34D399` | `#0E2921` | `#1A4B3B` |
| Warning | `#FBBF24` | `#2B200B` | `#533B11` |
| Error | `#FB7185` | `#2D1219` | `#57212E` |
| Info | `#60A5FA` | `#111E33` | `#1E3A5F` |
| Recording | `#F87171` | `#2D1414` | `#5C2424` |
| Processing | `#A59BF6` | `#1C1933` | `#373068` |
| Offline | `#969BA8` | `#1A1C22` | `#2F333D` |

## 2. Light Theme

| Token | Hex | Usage |
|---|---|---|
| `--vf-bg` | `#F5F6F8` | Application canvas / window background |
| `--vf-surface` | `#FFFFFF` | Sidebar, primary panels, cards |
| `--vf-surface-elevated` | `#FFFFFF` | Modals, popovers, floating panels |
| `--vf-surface-hover` | `#ECEEF2` | Hover state for interactive surfaces |
| `--vf-border` | `#E1E4E9` | Hairline dividers and card borders |
| `--vf-border-strong` | `#C8CDD6` | Focused/hovered borders, secondary buttons |
| `--vf-text-primary` | `#16181D` | Primary headings, body copy, labels |
| `--vf-text-secondary` | `#626875` | Supporting descriptions, table headers |
| `--vf-text-muted` | `#5F6673` | Metadata, icons (WCAG AA compliant on white/bg) |
| `--vf-accent` | `#5948D6` | Brand accent, solid buttons, links, focus rings |
| `--vf-accent-fill` | `#5948D6` | Primary button fill |
| `--vf-accent-fill-hover` | `#4A3AC2` | Primary button hover fill |
| `--vf-accent-text` | `#5948D6` | Accent text & active nav text |

### Light Theme Semantic Tokens

| Semantic State | Text / Icon | Soft Background | Border |
|---|---|---|---|
| Success | `#15803D` | `#ECFDF3` | `#BBF7D0` |
| Warning | `#B45309` | `#FFFBEB` | `#FDE68A` |
| Error | `#BE123C` | `#FFF1F2` | `#FECDD3` |
| Info | `#1D4ED8` | `#EFF6FF` | `#BFDBFE` |
| Recording | `#B91C1C` | `#FEF2F2` | `#FECACA` |
| Processing | `#5948D6` | `#F3F1FE` | `#D7D0FB` |
| Offline | `#5F6673` | `#F1F3F6` | `#DDE1E7` |

## 3. Verified WCAG Contrast Ratios

| Pair | Contrast | Result |
|---|---|---|
| Dark Primary `#F5F5F7` on `#0C0D10` | `17.85:1` | AAA |
| Dark Primary `#F5F5F7` on `#15171C` | `16.47:1` | AAA |
| Dark Primary `#F5F5F7` on `#1D2026` | `14.99:1` | AAA |
| Dark Secondary `#969BA8` on `#0C0D10` | `6.99:1` | AA |
| Dark Secondary `#969BA8` on `#15171C` | `6.45:1` | AA |
| Dark Secondary `#969BA8` on `#1D2026` | `5.87:1` | AA |
| Dark Muted `#727887` on `#0C0D10` / `#15171C` / `#1D2026` | `4.40 / 4.06 / 3.69:1` | AA-Large / Non-essential UI only |
| Dark Accent `#7465ED` on `#0C0D10` / `#15171C` | `4.47 / 4.12:1` | UI Graphics / Large Text |
| White `#FFFFFF` on Dark Accent Fill `#6050DB` | `5.73:1` | AA |
| Dark Accent Text `#A59BF6` on `#15171C` / `#1D2026` | `7.36 / 6.70:1` | AAA / AA |
| Dark Semantic Success/Warning/Error/Info/Recording on `#15171C` | `9.33 / 10.74 / 6.66 / 7.05 / 6.48:1` | AA–AAA |
| Light Primary `#16181D` on `#F5F6F8` / `#FFFFFF` | `16.42 / 17.76:1` | AAA |
| Light Secondary `#626875` on `#F5F6F8` / `#FFFFFF` | `5.17 / 5.59:1` | AA |
| Light Muted `#5F6673` on `#F5F6F8` / `#FFFFFF` | `5.34 / 5.78:1` | AA |
| Light Accent `#5948D6` on `#F5F6F8` / `#FFFFFF` | `5.84 / 6.32:1` | AA |
| White `#FFFFFF` on Light Accent `#5948D6` | `6.32:1` | AA |
| Light Semantic Success/Warning/Error/Info/Recording on `#FFFFFF` | `5.02 / 5.02 / 6.29 / 6.70 / 6.47:1` | AA |

## 4. Typography System

All fonts are **locally bundled** via `@fontsource` packages (zero CDN requests, offline-safe, strict CSP compliant):

| Role | Package & Font Family | Fallback Chain |
|---|---|---|
| Display / Brand Headings | `@fontsource/geist-sans` (`Geist Sans`) | `'Noto Sans Devanagari', system-ui, sans-serif` |
| UI & Body Copy | `@fontsource-variable/inter` (`Inter Variable`) | `'Noto Sans Devanagari', system-ui, -apple-system, 'Segoe UI', sans-serif` |
| Technical / Shortcuts / Diagnostics | `@fontsource-variable/jetbrains-mono` (`JetBrains Mono Variable`) | `ui-monospace, SFMono-Regular, Consolas, monospace` |
| Devanagari (Hindi) Fallback | `@fontsource/noto-sans-devanagari` (`Noto Sans Devanagari`) | System Devanagari fonts (`Nirmala UI` on Windows) |

### Type Scale (Desktop-Native)

| Token | Size | Line Height | Weight | Tracking | Usage |
|---|---|---|---|---|---|
| Display / Page Title | `20px` (`1.25rem`) | `1.3` | `600` | `-0.02em` | Top-level view headings (Geist Sans) |
| Section Heading | `14px` (`0.875rem`) | `1.4` | `600` | `-0.01em` | Card & group titles |
| Body | `13px–14px` | `1.5` | `400` | `0` | Primary readable text, descriptions |
| Control / Nav | `13px` (`0.8125rem`) | `1.35` | `500` | `0` | Buttons, sidebar nav items, inputs |
| Caption / Meta | `12px` (`0.75rem`) | `1.45` | `400` | `0` | Helper text, status descriptions |
| Micro / Badge / Kbd | `11px` (`0.6875rem`) | `1.2` | `500` | `0.01em` | Status pills, keycaps, section overlines |

### Numeric & Script Rules
- Use `font-variant-numeric: tabular-nums` for versions, counters, durations, ports, and diagnostic readouts.
- Allow adequate line-height (`1.5+`) for Devanagari glyphs (matras above and below the shirorekha require extra vertical clearance; avoid tight `leading-none` on Hindi strings).
- Use `truncate` / `min-w-0` defensively inside flex containers to prevent overflow on long Hindi or English strings.
