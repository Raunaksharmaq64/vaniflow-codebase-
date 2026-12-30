# VaaniFlow — Responsive Design System

## 1. Breakpoint Strategy

- **Mobile (`< 768px` / below `md:`):** Compact top header (`48px`), slide-over navigation drawer (closes on `Escape` / backdrop click), stacked single-column Dashboard (`3D stage` above `Profile` / `Readiness` hairline ledgers), fluid square 3D canvas (`w-[min(268px,100%)]`).
- **Tablet & Minimum Desktop (`768px–1023px` / `md:`–`lg:`):** Persistent collapsible sidebar (`216px` expanded, `58px` collapsed), clean stacked workspace grid.
- **Standard & Ultrawide Desktop (`1024px+` / `lg:+`):** Asymmetric 12-column editorial workspace (`col-span-6` focal 3D acoustic stage + `col-span-6` hairline ledger), centered within `max-w-[1040px]` so ultrawide monitors (`1920px+`, `2560px+`) retain balanced proportions.

## 2. Verified Viewports

- `1920×1080` desktop (captured)
- `1280×720` standard desktop (captured & inspected — full workspace fits above the fold)
- `820×560` minimum Tauri desktop window (captured & inspected — zero clipping)
- `768×1024` tablet (captured)
- `390×844` mobile (captured & inspected; tightened `min-w-0 overflow-hidden` on 3D stage section)

## 3. Touch, Safe Area & Devanagari Support

- Safe-area utility classes (`vf-safe-top`, `vf-safe-bottom`) prepared for future mobile webviews.
- Local `Noto Sans Devanagari` font bundled offline with generous line heights (`1.45–1.5`).
- Zero hover-only controls; all interactive targets reachable via keyboard and touch.
