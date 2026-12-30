# VaaniFlow — Desktop UX Guidelines

## 1. Windowing & Layout Discipline

- **Minimum window size:** `820 × 560` px (configured in `desktop/src-tauri/tauri.conf.json`).
- **Default window size:** `1080 × 720` px.
- **Full-viewport shell:** Root container uses `h-full` with fixed sidebar and independently scrollable main content area — no double scrollbars or website-style footers.
- **Responsive desktop scaling:** Support Windows DPI scaling (`100%`, `125%`, `150%`, `200%`). Grids collapse gracefully on narrow windows (`820px` wide) without horizontal clipping or overlapping badges.
- **High-density calm:** Prefer clean hairline-separated rows and aligned definition lists over walls of identical boxed cards.

## 2. Keyboard-First Navigation

- Every interactive control (nav items, buttons, selects, checkboxes, inputs) is reachable via `Tab` / `Shift+Tab` in logical visual order.
- Visible `:focus-visible` ring using `--vf-accent` (`2px` solid with offset) — never suppress outlines without a high-contrast replacement.
- Keyboard shortcuts rendered using the semantic `<Kbd>` component in `JetBrains Mono`.
- Future phase: Global command palette (`Ctrl+K`) and customizable system-wide dictation hotkeys (Phase 3).

## 3. Navigation & Sidebar Behavior

- Collapsible desktop sidebar (`228px` expanded, `64px` collapsed) with smooth spring width transition.
- Collapsed mode keeps icons centered with accessible `aria-label` and hover/focus tooltip titles.
- Footer region surfaces honest **Backend Connectivity** status (with non-color icon + label), **Privacy Mode** state, and **Theme Toggle** (Dark / Light).

## 4. System Tray & Native Lifecycle

- Close-to-tray behavior is scaffolded in `desktop/src-tauri/src/lib.rs` with tray menu actions (`Show`, `Hide`, `Quit`).
- Idle tray state must consume near-zero CPU (no polling timers or active animation loops).

## 5. Floating Voice Recording Widget Specification (UI Architecture for Phase 2)

The compact floating recording widget will be mounted as a dedicated, always-on-top, non-focus-stealing window when Phase 2 audio capture launches. It is designed to support these exact 12 visual states:

1. `idle` — Hidden or minimal standby indicator.
2. `initializing` — Microphone stream opening.
3. `listening` — Waiting for voice activity (VAD).
4. `recording` — Active capture with real-time audio-reactive waveform.
5. `silence_detected` — Trailing silence countdown before auto-stop.
6. `transcribing` — STT engine processing audio.
7. `refining` — AI mode post-processing text.
8. `inserting` — Writing text to the focused application.
9. `completed` — Brief confirmation before auto-dismiss.
10. `cancelled` — Immediate dismiss with subtle feedback.
11. `error` — Actionable message with retry/copy fallback.
12. `offline` — Local-only engine indicator when network is unavailable.

**Required widget elements (Phase 2+):** real audio-driven waveform, elapsed duration (`tabular-nums`), status label + icon, optional detected language pill (`EN` / `HI` / `HI-EN`), cancel button, and keyboard shortcut hint (`Esc` to cancel). Do **not** activate the microphone or fake live waveform activity during Phase 1.
