# VaaniFlow — Distribution & Deployment Guide

*VaaniFlow | Developed by Raunak Sharma*

## 1. Distribution Architecture

- **Website / Landing Page:** Static hosting (e.g., Vercel or GitHub Pages) — hosts product info, docs, SHA-256 checksums, and verified release download links.
- **Public Distribution Repository:** Separate repo `vaaniflow-releases/` using **GitHub Releases** for compiled Windows `.exe` installer assets (keeps private source code separate).
- **Local Runtime:** Backend and AI inference run 100% locally on each user's Windows PC. **Zero** centralized AI inference servers or hosted user databases are required.

*(Nothing has been published or deployed during this task.)*

## 2. Proposed `vaaniflow-releases/` Repository Structure

```text
vaaniflow-releases/
├── README.md
├── CHANGELOG.md
├── RELEASE_NOTES.md
├── INSTALLATION_GUIDE.md
├── KNOWN_LIMITATIONS.md
├── PRIVACY_POLICY.md
├── TERMS_AND_CONDITIONS.md
├── THIRD_PARTY_NOTICES.txt
└── SHA256SUMS.txt
```

Attached **GitHub Release Assets** (verify current GitHub Releases single-file size limits, typically 2 GB per asset, before uploading):
- `VaaniFlow-Lite-v<X.Y.Z>-windows-x64-setup.exe`
- `VaaniFlow-Offline-v<X.Y.Z>-windows-x64-setup.exe`

## 3. Website Specification

Required sections:
- Hero & product overview (English + Roman Hinglish, 100% offline CPU inference)
- **Download Lite** & **Download Offline** buttons *(use verified release URLs only — never invent links)*
- System requirements & edition comparison
- Setup guide link (`VAANIFLOW_COMPLETE_USER_GUIDE.pdf` / `VAANIFLOW_QUICK_START_GUIDE.pdf`)
- Real application screenshots
- Troubleshooting & FAQ
- Release history & SHA-256 checksum table
- Privacy Policy & Terms and Conditions
- Developer About section (**Raunak Sharma**, https://raunaksharmaq64.github.io/portfolieo/, https://github.com/raunaksharmaq64)
- Bug reporting guidelines

## 4. Model Distribution Plan

- **Whisper Small INT8:** Verified official `Systran/faster-whisper-small` (`MIT`), checksums in `MODEL_MANIFEST.json`.
- **Hinglish Swift INT8:** Locally converted from `Oriserve/Whisper-Hindi2Hinglish-Swift` (`Apache-2.0`, original `README.md` preserved). **No official Oriserve CTranslate2 endpoint exists.** Requires either developer-approved HTTPS release hosting or verified local import fallback. Do not upload model archives without explicit approval.
