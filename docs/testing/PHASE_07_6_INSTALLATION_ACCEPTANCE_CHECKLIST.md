# VaaniFlow — Phase 7.6 Installation Acceptance Checklist

1. Verify checksums against `dist/releases/v0.1.0/SHA256SUMS.txt` using `Get-FileHash`.
2. **Lite Installer (`78.94 MB`):** Run `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` (note: unsigned internal beta — expect Windows SmartScreen prompt). Verify launch, auto-backend startup, first-run model setup, English (`small`) & Hinglish (`hinglish-swift` via local import) dictation in Notepad, and uninstall data preservation.
3. **Complete Offline Installer (`552.77 MB`):** Disconnect internet on a clean Windows machine/VM, run `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe`, confirm both bundled models load offline with zero downloads.
4. Confirm Home shows **NO** `Accuracy | Live` toggle (single **Accuracy Mode** experience).
5. Verify **About** page (**Raunak Sharma**, verified links, 4 offline legal modals) and discreet sidebar footer attribution.
