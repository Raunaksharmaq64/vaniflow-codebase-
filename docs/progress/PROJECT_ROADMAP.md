# VaaniFlow — Project Roadmap

| Phase | Scope | Status |
|---|---|---|
| **Phase 1** | Project foundation, desktop architecture, FastAPI backend, SQLite migrations, settings persistence, provider interfaces, security baseline | Partially Complete (pending native Rust/Tauri toolchain) |
| **Phase 2** | Audio capture pipeline, VAD, Faster Whisper (CPU INT8 lazy-loaded), Groq Whisper, Sarvam AI integration | Planned |
| **Phase 3** | Global keyboard shortcuts and system-wide Windows text insertion (active window detection & safe paste/input) | Planned |
| **Phase 4** | AI text refinement (Gemini, Groq LLM), Hindi/English/Hinglish intelligence, AI Modes (Smart, Developer, Email, Translation, Command) | Planned |
| **Phase 5** | Full History UI, Personal Dictionary CRUD, analytics dashboard, refined UX polish | Planned |
| **Phase 6** | Performance profiling, reliability hardening, security audit, named-pipe IPC auth, comprehensive QA | Planned |
| **Phase 7** | Windows installer (NSIS/MSI), code signing, release pipeline | Planned |
| **Phase 8** | Optional SaaS infrastructure, accounts, billing, and monetization | Planned |
| **Phase 9 (Future)** | Mobile expansion — Android native Input Method Service (IME), iOS app + keyboard extension (respecting microphone/sandbox limits), mobile offline inference engines, and optional opt-in cross-device sync | Planned |

## Cross-Platform Architectural Continuity

Across all phases, core business logic, `/api/v1` contracts, provider interfaces, sync-ready SQLite schemas, and privacy/security policies (including Privacy Mode and OS-backed credential storage) remain platform-independent so Windows-first work does not block future Android and iOS clients.

