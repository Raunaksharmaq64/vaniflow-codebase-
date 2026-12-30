# VaaniFlow

VaaniFlow is a privacy-first, AI-powered, system-wide speech-to-text desktop application for Windows 10/11 designed for natural dictation in Hindi, English, and Hinglish.

> **Current Status:** Phase 1 — Project Foundation & Desktop Architecture (see [docs/progress/CURRENT_PROGRESS.md](docs/progress/CURRENT_PROGRESS.md) for verified status and blockers).

## Tech Stack

- **Desktop Shell:** Tauri v2 + Rust
- **Frontend:** React + TypeScript (strict mode) + Vite + Tailwind CSS + Lucide icons
- **Backend:** Python + FastAPI + Uvicorn + Pydantic + Pydantic Settings
- **Database:** SQLite with versioned migrations (stored in OS app data directory)
- **Quality & Testing:** Pytest, Vitest, React Testing Library, ESLint, Prettier, Ruff, Cargo fmt, Cargo clippy

## Repository Layout

```text
VaaniFlow/
├── AGENTS.md
├── README.md
├── CHANGELOG.md
├── SECURITY.md
├── .gitignore
├── .env.example
├── desktop/
│   ├── src/
│   ├── src-tauri/
│   └── tests/
├── backend/
│   ├── app/
│   ├── migrations/
│   ├── tests/
│   └── pyproject.toml
├── scripts/
│   ├── doctor.ps1
│   ├── setup.ps1
│   ├── dev.ps1
│   └── test.ps1
└── docs/
    ├── architecture/
    ├── progress/
    ├── testing/
    ├── security/
    ├── deployment/
    └── reports/
```

## Quick Start (Windows PowerShell)

**One-click launcher:** Double-click `Start VaaniFlow.bat` in the project root to start the FastAPI backend and the desktop app (or Vite frontend in your browser automatically if Rust/Cargo is not installed).

1. **Check environment prerequisites:**
   ```powershell
   .\scripts\doctor.ps1
   ```
2. **Set up Python virtual environment and dependencies:**
   ```powershell
   .\scripts\setup.ps1
   ```
3. **Run development environment (backend + desktop):**
   ```powershell
   .\scripts\dev.ps1
   ```
   To run only the backend and Vite web UI when Rust/MSVC Build Tools are not yet installed:
   ```powershell
   .\scripts\dev.ps1 -WebOnly
   ```
4. **Run automated tests and quality checks:**
   ```powershell
   .\scripts\test.ps1
   ```

## Security & Privacy Defaults

- Binds strictly to `127.0.0.1:8765` by default.
- Sensitive local API routes require a securely generated local session token (`X-VaaniFlow-Token`).
- No microphone recording, no Whisper model downloads, and no external API requests occur in Phase 1.
- No telemetry is collected.

See [SECURITY.md](SECURITY.md) for the full security policy and threat model summary.
