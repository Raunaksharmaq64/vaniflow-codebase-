# VaaniFlow — Complete Installation, Setup & User Guide

**Subtitle:** Offline Intelligent Voice Typing for Windows  
**Application Version:** `0.1.0` (Internal Beta)  
**Document Version:** `1.0`  
**Publication Date:** `2026-12-30`  
**Developer:** Raunak Sharma  
**Portfolio:** https://raunaksharmaq64.github.io/portfolieo/  
**GitHub:** https://github.com/raunaksharmaq64  

> *VaaniFlow | Developed by Raunak Sharma*

---

## Table of Contents

1. [Product Introduction](#1-product-introduction)
2. [System Requirements](#2-system-requirements)
3. [Edition Comparison (Lite vs Complete Offline)](#3-edition-comparison)
4. [What You Need to Download](#4-what-you-need-to-download)
5. [Download Integrity Verification (SHA-256)](#5-download-integrity-verification)
6. [Lite Edition Installation Walkthrough](#6-lite-edition-installation-walkthrough)
7. [Complete Offline Edition Installation Walkthrough](#7-complete-offline-edition-installation-walkthrough)
8. [First-Time Setup](#8-first-time-setup)
9. [Microphone Configuration on Windows 11](#9-microphone-configuration-on-windows-11)
10. [Your First Voice Typing Session](#10-your-first-voice-typing-session)
11. [Language Selection & Output Scripts](#11-language-selection--output-scripts)
12. [Complete Application Walkthrough](#12-complete-application-walkthrough)
13. [Floating Recording Widget](#13-floating-recording-widget)
14. [Supported Applications & Compatibility](#14-supported-applications--compatibility)
15. [Personal Dictionary & Correction Rules](#15-personal-dictionary--correction-rules)
16. [Accuracy Improvement Guide](#16-accuracy-improvement-guide)
17. [Performance Guide](#17-performance-guide)
18. [Privacy & Security](#18-privacy--security)
19. [Application Data & Storage Locations](#19-application-data--storage-locations)
20. [Updates & Version Management](#20-updates--version-management)
21. [Uninstallation](#21-uninstallation)
22. [Quick Troubleshooting & Support Links](#22-quick-troubleshooting--support-links)

---

## 1. Product Introduction

**VaaniFlow** is an offline-first Windows desktop voice typing application designed for **English**, **natural Roman Hinglish**, and optional **Hindi** dictation. It runs speech recognition locally on your computer's CPU using quantized INT8 models—no cloud APIs, no mandatory accounts, and no subscriptions.

### How VaaniFlow Works
1. Place your cursor inside a compatible Windows app (for example, Notepad, VS Code, Chrome, or Edge).
2. Press **`Ctrl + Shift + Space`** to begin recording.
3. Speak naturally.
4. Stop recording using **`Ctrl + Shift + Space`** again (or click **Stop** on the floating widget).
5. VaaniFlow transcribes the complete utterance locally on your computer and inserts the text at your cursor.

> **Important:** Live streaming word-by-word typing (**Live Mode**) is **disabled and deferred**. VaaniFlow uses **complete-utterance transcription**—text is generated and inserted after you stop recording.

### Who Is It For?
- Developers, writers, students, and professionals typing English or mixed Hindi-English (Hinglish) daily.
- Users on standard Windows laptops without a dedicated GPU who want local, privacy-focused dictation.

### Current Limitations (Internal Beta)
- Windows x64 only (macOS, Linux, Android, and iOS are not currently implemented).
- Installers are currently **unsigned internal-beta builds** (Windows SmartScreen may show an "Unknown Publisher" notice).
- Real-world recognition quality depends on microphone clarity, room noise, speaking pace, and selected model.

---

## 2. System Requirements

### Minimum Tested Configuration (Development Baseline)
- **Operating System:** Windows 11 (x64)
- **Processor:** AMD Ryzen 5 (4 cores / 8 logical threads), CPU-only
- **Memory (RAM):** 8 GB total (`7.28 GB` usable measured)
- **Disk Space:** ~600 MB–1.2 GB depending on edition and installed models
- **Audio:** Working built-in or external microphone with Windows desktop app access enabled
- **WebView2 Runtime:** Microsoft Edge WebView2 Runtime (preinstalled on Windows 11)
- **Internet:** Required only for Lite edition initial model download; **not required** for offline transcription

### Recommended Configuration
- **Operating System:** Windows 11 (x64)
- **Memory (RAM):** 8 GB or higher (16 GB recommended if running heavy browser tabs/IDEs alongside Whisper Small)
- **Microphone:** Clean headset or USB condenser microphone positioned comfortably close

### Untested Configurations
- Windows 10 (expected compatible, not yet verified on a clean Windows 10 machine)
- ARM64 Windows devices
- Systems with less than 8 GB RAM

---

## 3. Edition Comparison

Both editions share the exact same application codebase, identity (`com.vaaniflow.desktop`), database schema, security model, and user experience.

| Feature | VaaniFlow Lite | VaaniFlow Complete Offline |
|---|---|---|
| Installer Size *(historical Phase 7.1 build; confirm final Phase 7.6 release notes)* | ~`78.93 MB` | ~`552.73 MB` |
| Installed Footprint | Smaller initial app footprint (models stored separately) | Includes bundled Whisper Small + Hinglish Swift weights |
| Bundled Desktop App & Local Backend | Yes (PyTorch-free standalone backend) | Yes (PyTorch-free standalone backend) |
| Bundled AI Models | None (download after consent on first run) | Whisper Small (`463.69 MB`) + Hinglish Swift (`77.69 MB`) |
| Initial Internet Requirement | Yes (for downloading selected models and WebView2 bootstrapper if missing) | Not required for models (WebView2 bootstrapper note applies if runtime missing on clean PC) |
| Offline Inference After Setup | Yes | Yes |
| Best For | Users with fast internet who want a small download | Users needing pre-bundled models ready without downloading weights |

---

## 4. What You Need to Download

### Lite Edition Checklist
1. Official `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` *(verified official release channel only)*
2. Inside first-run setup: choose **Whisper Small** (English) and/or **Hinglish Swift** (Roman Hinglish)
3. Microsoft Edge WebView2 Runtime *(already present on Windows 11; Lite uses Microsoft's bootstrapper if missing)*

### Complete Offline Edition Checklist
1. Official `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` *(verified official release channel only)*
2. Microsoft Edge WebView2 Runtime *(preinstalled on Windows 11)*

### What You Do **Not** Need to Install
End users do **not** need to install Python, Node.js, npm, Rust, Cargo, Visual Studio, Git, Docker, or PyTorch. The production backend is packaged standalone and is PyTorch-free.

> **Security Warning:** Only download VaaniFlow installers from official release channels published by Raunak Sharma. Never download repackaged installers from third-party mirror sites.

---

## 5. Download Integrity Verification

Before launching an installer, verify its SHA-256 checksum in Windows PowerShell:

```powershell
Get-FileHash "PATH-TO-INSTALLER.exe" -Algorithm SHA256
```

Compare the returned 64-character hash with the matching entry in `SHA256SUMS.txt` from the same official release.

### About Unsigned Internal-Beta Warnings
Current internal-beta builds are **not Authenticode code-signed**. Windows SmartScreen may display an **Unknown Publisher** notice. Verify that:
1. You downloaded the file from the official release source.
2. The SHA-256 hash matches `SHA256SUMS.txt` exactly.

**Do not** disable Windows Defender or SmartScreen.

---

## 6. Lite Edition Installation Walkthrough

1. Download `VaaniFlow-Lite-v0.1.0-windows-x64-setup.exe` from the official release source.
2. Verify the SHA-256 hash with `Get-FileHash`.
3. Double-click the setup executable to launch the NSIS installer.
4. Review the installation prompt (Lite installs **per-user** by default and does not require administrator privileges).
5. Confirm installation options (Start Menu shortcut is created automatically).
6. Wait for installation to finish.
7. Launch **VaaniFlow** from the Start Menu.
8. Select your preferred language (**English**, **Roman Hinglish**, or both).
9. Approve downloading the required local model(s). *(Note: If no approved HTTPS endpoint is configured for Hinglish Swift in your beta build, use verified local model import.)*
10. Wait for model integrity verification to complete.
11. Grant Windows microphone permission when prompted.
12. Confirm or customize your global shortcut (default: **`Ctrl + Shift + Space`**).
13. Perform a short test recording inside the app or Notepad.

---

## 7. Complete Offline Edition Installation Walkthrough

1. Download `VaaniFlow-Offline-v0.1.0-windows-x64-setup.exe` from the official release source.
2. Verify its SHA-256 hash against `SHA256SUMS.txt`.
3. Confirm you have Microsoft Edge WebView2 Runtime (built into Windows 11) and at least ~1.2 GB free disk space.
4. Launch the setup executable.
5. Complete the per-user installation.
6. Open **VaaniFlow** from the Start Menu.
7. Confirm bundled models (**Whisper Small** and **Hinglish Swift**) show as installed/ready.
8. Grant Windows microphone permission if prompted.
9. Choose **English** or **Roman Hinglish**.
10. Complete a test recording in Notepad using **`Ctrl + Shift + Space`**.

> **Note:** On Windows 11 where WebView2 is already installed, no internet is required for setup or transcription. Completely offline *bootstrap* on a bare machine lacking WebView2 requires Microsoft's standalone offline WebView2 runtime installer.

---

## 8. First-Time Setup

When VaaniFlow starts:
- The desktop shell automatically starts and supervises the local loopback backend (`127.0.0.1:8765`).
- A local session credential is created and verified automatically in native mode.
- The **Backend Connected** status indicator turns green when ready.
- In **Settings → Offline Models** (or the first-run modal), confirm your selected model shows **Ready**.
- No account creation, sign-in, or email collection is required.

---

## 9. Microphone Configuration on Windows 11

1. Open **Windows Settings → System → Sound → Input**.
2. Choose your preferred microphone (headset/USB mic recommended over built-in laptop array when in noisy rooms).
3. Speak normally and verify the **Input volume** bar moves.
4. Open **Windows Settings → Privacy & security → Microphone**.
5. Ensure **Microphone access** is **On**.
6. Ensure **Let desktop apps access your microphone** is **On**.
7. Check that your headset/microphone is not muted by a hardware switch.
8. **Bluetooth tip:** Hands-free Bluetooth headsets can switch audio profiles and briefly clip initial syllables; wired headsets generally deliver cleaner capture.

---

## 10. Your First Voice Typing Session

1. Open **Notepad**.
2. Click inside the blank text area so the blinking cursor is visible.
3. Press **`Ctrl + Shift + Space`**.
4. Wait briefly for the compact floating recording widget to appear.
5. Speak clearly, for example:
   - **English:** `Hello everyone. This is my first voice typing session using VaaniFlow.`
   - **Roman Hinglish:** `Hello dosto, main VaaniFlow ka use karke voice typing kar raha hoon.`
6. Press **`Ctrl + Shift + Space`** again (or click **Stop** on the widget).
7. Wait for local CPU transcription to complete.
8. Confirm the text appears at your cursor in Notepad.

---

## 11. Language Selection & Output Scripts

- **English (`en`):** Uses **Whisper Small** (recommended for Indian-accent English and technical vocabulary such as `FastAPI`, `PostgreSQL`, `Next.js`, `JWT`).
- **Roman Hinglish (`hi-en`):** Uses **Hinglish Swift** (outputs native Roman Hinglish directly without lossy Devanagari-to-Roman conversion) or manual model selection.
- **Hindi (`hi`):** Preserves Devanagari script when selected.

VaaniFlow maintains **single-model residency**—only one speech model is loaded into memory at a time to protect 8 GB RAM laptops. Models never switch mid-recording.

---

## 12. Complete Application Walkthrough

- **Dashboard (Home):** Start/Stop recording controls, real-time waveform, language selector, local model selector, inference profile (`Fast` / `Balanced` / `Accuracy`), writing mode selector, transcript editor, Copy/Save/Clear buttons, optional local audio diagnostic playback, and **Raw diagnostic mode** / **Silero VAD** toggles.
- **History:** View, search, filter, edit, copy, export, delete individual transcripts, or clear all local history stored in SQLite.
- **Personal Dictionary:** Add, edit, toggle ON/OFF, delete, search, export, and import custom vocabulary and deterministic word-boundary correction rules.
- **Writing Modes:** Select `Raw`, `Clean`, `Smart`, `Professional`, or `Developer` mode and test transformations in the live **Refinement Comparison Preview**.
- **Settings:** Theme (`Dark` / `Light` / `System`), language preference, global shortcut configuration, offline model management (download/load/unload/delete), graphics quality (`Auto` / `High` / `Balanced` / `Low` / `Disabled`), and privacy controls.
- **System Health:** Backend connectivity, runtime mode (`Native Tauri`), SQLite migration status, provider status, and storage volume free space.
- **About:** Product version, developer profile (**Raunak Sharma**), verified Portfolio & GitHub links, and offline-readable Privacy Policy, Terms & Conditions, Data & Security, and Open-Source Licenses.

*(Screenshot placeholders: Replace `assets/dashboard-workspace-dark.png` with final Phase 7.6 production screenshots if UI changes.)*

---

## 13. Floating Recording Widget

The lightweight floating widget appears only during active voice typing sessions:
- Shows real microphone status and duration.
- **Stop:** Finalizes recording, transcribes locally, and inserts text into the validated original target window.
- **Cancel:** Aborts recording and prevents transcription/insertion.
- Auto-hides after completion.

The widget intentionally excludes the 3D engine and full dashboard so it stays fast and tiny.

---

## 14. Supported Applications & Compatibility

| Application | Status | Notes |
|---|---|---|
| Windows Notepad | Verified (Phase 3); re-verify Phase 7.6 build | Standard text insertion target |
| Google Chrome / Microsoft Edge | Expected compatible | Manual matrix re-verification pending |
| VS Code | Expected compatible | Test without triggering terminal commands |
| IntelliJ IDEA / Microsoft Word | Untested | Verify manually if installed |
| WhatsApp Web / Gmail / ChatGPT | Untested | Never auto-sends messages or submits forms |
| Windows Terminal | Untested | Test harmless text only (never auto-executes) |

**Protected / Elevated Windows:** Windows UIPI blocks synthetic input into administrator-elevated windows when VaaniFlow runs as a standard user. In those cases, VaaniFlow preserves your transcript so you can copy it manually.

---

## 15. Personal Dictionary & Correction Rules

Open **Personal Dictionary** to add custom names, brands, and technical terms applied strictly on word boundaries (so short rules like `go` never corrupt `good` or `going`):

- `Raunak Sharma`
- `VaaniFlow`
- `FastAPI`
- `PostgreSQL`
- `Next.js`
- `GitHub`

Use **Export** / **Import** to back up or move your dictionary as JSON.

---

## 16. Accuracy Improvement Guide

- Match the selected language mode to what you are speaking (`English` vs `Hinglish`).
- Speak in complete, natural phrases at a steady pace.
- Keep your microphone 10–20 cm away and avoid clipping/distortion.
- Reduce fan, TV, or street noise when possible.
- Use **Raw diagnostic mode** and local `<audio controls>` playback on the Dashboard if results seem off—listen first to verify microphone quality.
- Always review important names, numbers, or commands before sending.

---

## 17. Performance Guide

Reference isolated CPU INT8 measurements (AMD Ryzen 5, 8 GB RAM, `cpu_threads=4`):

| Model | Disk Size | Cold Load | Peak RSS (model process) | Typical Short Sample Latency |
|---|---|---|---|---|
| `hinglish-swift` | `77.7 MB` | `~266 ms` | `~287–289 MB` | `~1.09 s` median |
| `small` | `463.7 MB` | `~1.55 s` | `~692–744 MB` | `~3.31 s` median |

Warm model reuse is near-instant (`<1 ms` handle lookup). If RAM is tight, close heavy browser tabs or switch to **Low** graphics quality in Settings.

---

## 18. Privacy & Security

- Speech audio is processed **locally** on `127.0.0.1` (`local_files_only=True`).
- Zero mandatory accounts, zero cloud transcription, zero telemetry by default.
- Local API endpoints require a random session token verified in constant time.
- Diagnostic audio playback lives strictly in browser memory (`blob:` URL) and is never written to disk.
- Transcript history is saved locally in SQLite only when retention is enabled or when you click **Save**.
- Offline legal documents (**Privacy Policy**, **Terms & Conditions**, **Data & Security**, **Open-Source Licenses**) are accessible from **About**.

---

## 19. Application Data & Storage Locations

Production Windows writable root:

```text
%LOCALAPPDATA%\VaaniFlow
```

- **Settings & History DB:** `%LOCALAPPDATA%\VaaniFlow\vaaniflow.db`
- **Downloaded Models:** `%LOCALAPPDATA%\VaaniFlow\models\`
- **Session Token:** `%LOCALAPPDATA%\VaaniFlow\session.token`

Back up `vaaniflow.db` or export your dictionary before manually modifying or deleting files in this directory.

---

## 20. Updates & Version Management

Automatic updates are **not** currently implemented. To update:
1. Check your installed version in **About**.
2. Download the newer official installer and verify its SHA-256 checksum.
3. Close VaaniFlow from the system tray.
4. Run the new installer (user data under `%LOCALAPPDATA%\VaaniFlow` is preserved).

---

## 21. Uninstallation

1. Open **Windows Settings → Apps → Installed apps**.
2. Locate **VaaniFlow** and click **Uninstall**.
3. Follow the uninstall prompt.
4. Your local user data (`%LOCALAPPDATA%\VaaniFlow`) is **preserved by default** so transcripts, settings, and downloaded models are not lost accidentally. Delete that folder manually only if you want complete removal.

---

## 22. Quick Troubleshooting & Support Links

For full error recovery steps, see [VAANIFLOW_TROUBLESHOOTING_GUIDE.md](VAANIFLOW_TROUBLESHOOTING_GUIDE.md) and [VAANIFLOW_FAQ.md](VAANIFLOW_FAQ.md).

- **Developer:** Raunak Sharma
- **Portfolio:** https://raunaksharmaq64.github.io/portfolieo/
- **GitHub:** https://github.com/raunaksharmaq64
- **Support Email:** Pending (not yet published)
