# VaaniFlow — Native Windows Architecture (Tauri v2 + Rust)

## 1. Module Separation (`desktop/src-tauri/src/`)

Pure domain logic is strictly isolated from Win32 API calls so core invariants are unit-testable without OS side effects:

- `session.rs` — Authoritative 16-state `SessionCoordinator` (`IDLE`, `ACTIVATING`, `REQUESTING_PERMISSION`, `RECORDING`, `STOPPING`, `PREPROCESSING`, `MODEL_LOADING`, `QUEUED`, `TRANSCRIBING`, `VALIDATING_TARGET`, `INSERTING`, `COMPLETED`, `CANCELLING`, `CANCELLED`, `TARGET_UNAVAILABLE`, `ERROR`). Rejects duplicate activation and stale session IDs.
- `shortcut.rs` — Global shortcut parser/validator (`Ctrl+Shift+Space`), modifier normalization, and reserved OS combo rejection (`Ctrl+Alt+Delete`, `Alt+F4`, `Win+L`, `Ctrl+C`, `Ctrl+V`).
- `target.rs` — Minimal foreground window identity (`hwnd`, `pid`, `app_name`, `session_id`), case-insensitive application exclusion matching, and safe target-change validator. Never stores document contents or unnecessary titles.
- `insertion.rs` — Insertion strategy model (`unicode`, `clipboard`, `manual`) and sequence-number clipboard restoration policy (refuses to overwrite newer clipboard data). Never auto-presses Enter or submits forms.
- `widget_pos.rs` — Multi-monitor, DPI-aware floating capsule position calculator supporting `bottom-center`, `top-center`, `bottom-right`, work-area clamping, and negative secondary monitor coordinates.
- `supervisor.rs` — Owned backend process tracking (`None` / `OwnedByApp` / `External`) ensuring externally launched backends are never terminated on quit.
- `lib.rs` — Wires modules into Tauri v2 state, enhanced system tray (`Show VaaniFlow`, `Hide to Tray`, `Open Settings`, `Quit VaaniFlow`), close-to-tray behavior, and scoped IPC commands.

## 2. Activation Pending Native Toolchain

Once Rust & Cargo, MSVC Build Tools, and Windows 10/11 SDK are installed, enable:
- `tauri-plugin-global-shortcut` (system-wide toggle / push-to-talk registration)
- `tauri-plugin-single-instance` (prevent duplicate app instances)
- `tauri-plugin-autostart` (explicit opt-in launch-at-login, disabled by default)
- `windows-sys` (`GetForegroundWindow`, `GetWindowThreadProcessId`, `IsWindow`, `SendInput`, `GetClipboardSequenceNumber`)
