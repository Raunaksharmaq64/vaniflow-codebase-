# VaaniFlow — Phase 6 Manual Test Checklist

1. Launch VaaniFlow via `scripts/dev.ps1` and confirm **Backend Connected**, **Native Tauri** runtime, and all 4 models listed (`tiny`, `base`, `small`, `hinglish-swift`).
2. Confirm **Local Audio Playback** (`<audio controls>`) works inside native Tauri WebView2 with the updated `media-src 'self' blob:` CSP.
3. Record 5–10 real **English** sentences with `SMALL · Ready` (balanced) and confirm accuracy & zero repetition.
4. Record 5–10 real **Hinglish** sentences with `HINGLISH-SWIFT · Ready` vs `SMALL · Ready` and compare Roman output quality.
5. Verify **Global Shortcut** (`Ctrl+Shift+Space`) start/stop and **Widget Stop** button in **Notepad**, **Chrome/Edge**, and **VS Code**.
6. Verify **focus change safety** (switch window mid-recording → insertion withheld, transcript preserved for manual copy).
7. Verify **clipboard preservation** (copy a secret word before dictation → still intact afterward).
8. Verify **offline mode** (disconnect Wi-Fi → both `small` and `hinglish-swift` still transcribe).
9. Verify **clean shutdown** (Quit from tray → zero orphan `python.exe` / `vaaniflow-desktop.exe` processes).
10. Verify **combined Task Manager RAM/CPU** at idle, during `hinglish-swift`, and during `small`.
