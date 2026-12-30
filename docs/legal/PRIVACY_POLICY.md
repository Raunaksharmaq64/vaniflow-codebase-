# VaaniFlow — Privacy Policy (Draft)

> **Status:** Draft — pending final developer review before public distribution.  
> **Last Updated:** 2026-12-30  
> **Developer:** Raunak Sharma

## 1. Offline-First Speech Processing
VaaniFlow processes speech locally on your Windows device using installed offline Whisper models (`CTranslate2` INT8). Audio and transcripts are not transmitted to any VaaniFlow cloud server.

## 2. Microphone Access & Temporary Audio Handling
The microphone is activated **only** when you explicitly start recording or trigger your configured global keyboard shortcut. Audio buffers are processed in memory for transcription and are not permanently retained unless you explicitly enable audio retention in Settings.

## 3. Local Storage & User-Controlled Deletion
Preferences, optional transcription history, personal dictionary entries, and correction rules are stored locally in SQLite inside your app data directory (`%LOCALAPPDATA%\VaaniFlow` on Windows, or your configured `VAANIFLOW_DATA_DIR`). You can delete individual items or clear history anytime inside the app.

## 4. Model Downloads & Network Usage
The Lite edition downloads optional speech models only with your explicit consent from configured model sources (such as Hugging Face). Opening external developer links (Portfolio, GitHub) uses your default browser and requires internet access.

## 5. Security & Operating System Boundaries
The local backend binds strictly to loopback (`127.0.0.1`) and requires a per-session authentication token (`X-VaaniFlow-Token`) on protected routes. Operating system and Microsoft Edge WebView2 behavior are governed by Microsoft policies.

## 6. Known Limitations
- Local file-based session token delivery relies on Windows user-profile ACLs.
- No regulatory certification (e.g., HIPAA, SOC 2) is claimed.
