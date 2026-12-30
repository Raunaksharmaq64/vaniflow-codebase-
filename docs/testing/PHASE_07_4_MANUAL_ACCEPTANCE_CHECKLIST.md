# VaaniFlow — Phase 7.4 Manual Acceptance Checklist

1. **Launch:** `& ".\Start VaaniFlow.bat"` — confirm `Ready` status and clean Home page.
2. **Accuracy Mode (default):** Record English & Roman Hinglish, stop, verify accurate full-context transcription and clipboard preservation.
3. **Live Typing Mode:** Toggle **Accuracy | Live** → `Live`, test `POST /api/v1/live/sessions` workflow once wired to live segment emission from frontend microphone hook.
4. **Floating Widget:** Press `Ctrl+Shift+Space`, speak quietly, normally, and loudly, confirm all 28 Canvas 2D waveform bars respond smoothly and stop when hidden.
5. **About & Legal:** Verify `RS` monogram, **Raunak Sharma** profile, **View Portfolio**, **GitHub**, and all 4 offline legal modals.
6. **Backend Supervision:** Confirm VaaniFlow refuses to trust an unrelated process occupying port `8765` and never kills unrelated processes.
7. **Target App Matrix:** Test Notepad, VS Code, Chrome, Edge, Gmail, WhatsApp Web (harmless text only — confirm zero auto-submit and zero duplicate text).
