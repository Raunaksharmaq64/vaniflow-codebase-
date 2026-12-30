# VaaniFlow — System Architecture

## 1. Overview

VaaniFlow uses a lightweight, local-first, dual-process desktop architecture optimized for Windows 10/11 laptops with constrained hardware (AMD Ryzen 5, 8 GB RAM, no dedicated GPU).

```mermaid
flowchart LR
    subgraph Desktop["Tauri v2 Desktop Shell (desktop/)"]
        UI["React + TypeScript + Tailwind UI"]
        Tray["System Tray & Window Lifecycle"]
        IPC["Tauri IPC (Least Privilege)"]
        UI <--> IPC
        Tray <--> IPC
    end

    subgraph Backend["Local FastAPI Backend (backend/)"]
        API["FastAPI v1 Router (127.0.0.1:8765)"]
        Auth["Session Token Auth (X-VaaniFlow-Token)"]
        Svc["Application Services"]
        Repo["SQLite Repositories"]
        Prov["Provider Registry (Stubs in Phase 1)"]
        API --> Auth --> Svc
        Svc --> Repo
        Svc --> Prov
    end

    subgraph Storage["OS App Data (%LOCALAPPDATA%\\VaaniFlow)"]
        DB[("SQLite DB (WAL mode)")]
        Tok["session.token"]
    end

    UI -- "HTTP/JSON + X-VaaniFlow-Token" --> API
    Repo <--> DB
    Auth -. "validates against" .-> Tok
```

## 2. Design Principles

- **Separation of concerns:** Presentation (`desktop/src`), native desktop integration (`desktop/src-tauri`), HTTP API & orchestration (`backend/app/api`, `backend/app/services`), persistence (`backend/app/repositories`, `backend/app/database`), and extensible engine contracts (`backend/app/providers`).
- **Low idle footprint:** No AI models are loaded at startup. No background polling beyond lightweight user-initiated or infrequent backend health checks.
- **Privacy by default:** Localhost-only binding (`127.0.0.1`), session-token authentication on `/api/v1/*`, zero telemetry, and strict opt-in for future external AI providers.
- **Honest status reporting:** Unimplemented future capabilities explicitly report `planned` or `not_implemented` rather than simulating success.

## 3. Cross-Platform Readiness (Windows, Android, iOS)

VaaniFlow prioritizes Windows 10/11 first, while structuring boundaries so future mobile clients reuse the same domain contracts, API semantics, and privacy guarantees:

- **Core vs. Platform Adapters:** Business logic (`backend/app/services`), API contracts (`backend/app/schemas`), and provider interfaces (`backend/app/providers`) avoid Windows-only assumptions. Platform-specific concerns (data directory resolution in `backend/app/core/paths.py`, future audio capture, hotkeys/text insertion, and secure credential storage) sit behind replaceable adapter boundaries.
- **Future Android Client:** Designed to integrate via a native Android **Input Method Service (IME)** for system-wide voice typing, backed by **Android Keystore** for any optional cloud credentials.
- **Future iOS Client:** Designed to respect iOS keyboard extension memory limits, sandboxing, and microphone access restrictions (using a host app handoff where required), backed by **iOS Keychain**.
- **Offline Engine Portability:** Provider contracts (`SpeechToTextProvider`, `RefinementProvider`) remain runtime-agnostic so future mobile-friendly offline engines can implement the same interface without altering domain logic.
- **Sync-Ready Storage:** SQLite tables use stable string UUID-compatible keys and UTC ISO-8601 timestamps to enable optional, opt-in cloud synchronization in future phases while keeping local storage primary.
- **Cross-Platform Privacy Parity:** Privacy Mode, explicit microphone consent, zero hidden telemetry, and no silent cloud failover apply identically on Windows, Android, and iOS.

## 4. Directory Deviations & Rationale

- `desktop/src/styles/` holds Tailwind v4 CSS entry and theme tokens.
- `desktop/tests/` holds Vitest + React Testing Library automated tests.
- `backend/migrations/` holds versioned raw SQL migration files applied deterministically by `backend/app/database/migrations.py`.
- `backend/app/core/paths.py` resolves OS-appropriate app data directories so user data is never stored inside the repository tree.

