# VaaniFlow — Troubleshooting Guide

*VaaniFlow | Developed by Raunak Sharma*

## Complete Troubleshooting Matrix

| Symptom | Possible Cause | Solution | Escalation |
|---|---|---|---|
| Installer does not open | Corrupted download or blocked file | Re-download from official source and verify SHA-256 with `Get-FileHash` | Report Windows version & hash |
| SmartScreen "Unknown Publisher" warning | Installer is unsigned (internal beta) | Confirm official source and exact SHA-256 match against `SHA256SUMS.txt` (do **not** disable Defender) | Pending Authenticode signing |
| WebView2 missing error | Bare Windows install lacks WebView2 | Install official Microsoft Edge WebView2 Runtime | Report OS build |
| Application fails to launch | Damaged install or blocked binary | Reinstall per-user; check Antivirus quarantine logs | Share error dialog text |
| Backend Disconnected | Local backend still starting or failed | Wait a few seconds and click Refresh on **System Health** | Check port `8765` conflicts |
| Backend startup timeout | Heavy CPU load or antivirus scan | Close heavy apps and relaunch VaaniFlow from Start Menu | Report startup duration |
| Port conflict (`8765`) | Another local app uses port `8765` | Close conflicting local server and relaunch VaaniFlow | Note conflicting process name |
| Model missing | Lite install or deleted weights | Download or load model in **Settings → Offline Models** | Confirm free disk space |
| Model download failed | Dropped network or endpoint unavailable | Retry download with stable internet; use local import if endpoint is blocked | Check error banner |
| Model integrity verification failed | Incomplete/corrupted file | Delete model entry in Settings and re-download / re-import | Share model ID & error |
| Insufficient disk space | Low space on `%LOCALAPPDATA%` drive | Free at least 1 GB (or remove unused models in Settings) | Check free MB in Settings |
| Microphone unavailable | No mic connected or disabled | Connect mic and check **Windows Settings → System → Sound → Input** | Test in Windows Sound Recorder |
| Microphone permission denied | Windows privacy setting off | Enable **Privacy & security → Microphone → Let desktop apps access your microphone** | Restart VaaniFlow |
| Shortcut (`Ctrl+Shift+Space`) does not work | Conflicting global hotkey | Change shortcut in **Settings** and restart VaaniFlow | Note conflicting app |
| Shortcut conflict warning | Reserved OS combo (`Ctrl+C`, `Alt+F4`, etc.) | Choose a non-reserved combo such as `Ctrl+Alt+Space` | — |
| Widget does not appear | Main app not running or shortcut unregistered | Check system tray icon and verify shortcut registration | Restart VaaniFlow |
| Widget animation does not respond | Muted mic or zero audio samples | Check Windows input level bar; verify selected mic in Dashboard | Test local audio playback |
| Recording produces empty text | Silence, too short (<0.25s), or suspended AudioContext | Speak clearly for >1s, verify playback audio is audible, try toggling **Silero VAD** off | Report capture stats |
| Incorrect language output | Wrong language mode selected | Select **English** for English or **Hinglish** for mixed Hindi-English | Compare **Raw Whisper** output |
| Poor transcription accuracy | Noisy mic, clipping, or wrong model | Use **Small** for English/tech, **Hinglish Swift** for Roman Hinglish; play back audio to verify clarity | Share spoken vs output example |
| Unexpected script (e.g. Devanagari/Urdu) | Wrong model/mode pairing | Use **Hinglish Swift** for native Roman Hinglish or explicit **English** mode | Report detected language |
| Repeated phrase hallucinations | Trailing silence/noise loop | Update to latest build with anti-repetition guards; stop promptly after speaking | Report exact sample |
| Text not inserted | Focus changed or elevated target window | Keep cursor in target app; if blocked by UIPI, copy from Dashboard transcript box | Note target app name |
| Clipboard-related issue | App clipboard contention | VaaniFlow checks clipboard sequence numbers before restoring; re-copy if another tool locked clipboard | Report target app |
| Application target changed | Switched windows mid-recording | Expected safety behavior—VaaniFlow withholds insertion and preserves text | Copy manually |
| High CPU usage | Active CPU INT8 transcription | Expected briefly during inference; wait for completion | Close unused apps |
| High RAM usage | Large model loaded alongside heavy apps | Switch from `small` to `hinglish-swift`, unload idle model, or lower graphics quality | Report Task Manager RAM |
| Application freezes | System memory exhaustion / paging | Wait briefly or restart VaaniFlow from Task Manager | Report total/free RAM |
| History not visible | Retention disabled or filters active | Enable retention or click **Save**; clear search/language filters on **History** | Check **System Health** DB status |
| Fails after sleep/resume | Audio driver/context stale | Re-select microphone or restart VaaniFlow from tray | Report audio device model |
| Uninstall issue | App still running in tray | Right-click tray icon → **Quit VaaniFlow**, then uninstall again | Retry from Windows Settings |

## Bug Reporting Guidelines

Include:
- VaaniFlow version & edition (`Lite` / `Offline`)
- Windows version, CPU, and RAM
- Selected language & model
- Exact steps to reproduce, expected vs actual behavior
- Privacy-safe error message text

**Never share:** session tokens, passwords, private recordings, private transcripts, or personal documents.

- GitHub: https://github.com/raunaksharmaq64
- Portfolio: https://raunaksharmaq64.github.io/portfolieo/
- Support Email: *Pending (not yet published)*
