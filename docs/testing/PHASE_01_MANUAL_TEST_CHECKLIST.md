# VaaniFlow — Phase 1 Manual Test Checklist

Use this checklist after installing Rust/Cargo, MSVC Build Tools, and Windows 10/11 SDK.

## 1. Environment & Native Build
- [ ] Run `.\scripts\doctor.ps1` and verify exit code `0` (zero missing mandatory items).
- [ ] Run `.\scripts\test.ps1 -Strict` and verify all backend, frontend, and Rust checks (`cargo fmt`, `cargo check`, `cargo clippy`, `cargo test`) report `PASS`.
- [ ] Verify native release or debug build produces a working executable under `desktop/src-tauri/target/`.

## 2. Native Desktop Lifecycle & System Tray
- [ ] Launch via `.\scripts\dev.ps1` (without `-WebOnly`).
- [ ] Confirm main window opens at `1080×720` with VaaniFlow icon visible in taskbar and titlebar.
- [ ] Test minimize, maximize, restore, and resize down to minimum `820×560`.
- [ ] Click window close button (`X`) and confirm window hides to system tray (process remains alive).
- [ ] Right-click system tray icon → **Show VaaniFlow** → confirm window restores and focuses.
- [ ] Right-click system tray icon → **Hide to Tray** → confirm window hides.
- [ ] Right-click system tray icon → **Quit VaaniFlow** → confirm app exits cleanly with zero orphan `python.exe` or `node.exe` processes in Task Manager.

## 3. Visual & Theme QA
- [ ] Verify **Dark mode** and **Light mode** on all 6 pages (`Dashboard`, `History`, `Personal Dictionary`, `AI Modes`, `Settings`, `System Health`).
- [ ] Verify collapsed sidebar (`60px`) and expanded sidebar (`228px`) with crisp tooltips and active nav pill.
- [ ] Verify Hindi Devanagari text (`हिन्दी`) renders cleanly without glyph boxes (`□`) or clipped matras.
- [ ] Test at Windows display scaling `100%`, `125%`, and `150%` for crisp typography and zero clipping.
- [ ] Capture screenshots for Light mode and remaining secondary pages under `docs/testing/screenshots/phase-01/`.

## 4. Backend Connectivity & Persistence
- [ ] Copy session token from `%LOCALAPPDATA%\VaaniFlow\session.token` if testing in `-WebOnly` browser mode and confirm Settings → Apply Token connects.
- [ ] Change Theme, Language (`hi`), and Hotkey in Settings, restart the app, and verify all values persist from SQLite.
- [ ] Confirm Privacy Mode toggle blocks selecting `Cloud` transcription mode with an accessible alert.
