# VaaniFlow — Threat Model (Phase 1)

## 1. Assets Protected

- User settings and privacy mode configuration
- Local API session credential (`session.token`)
- Future microphone audio buffers and transcription text
- Future cloud API keys (Groq, Sarvam AI, Gemini)

## 2. STRIDE Analysis (Summary)

| Category | Threat | Phase 1 Mitigation | Residual Risk / Future Work |
|---|---|---|---|
| **Spoofing** | Local process or malicious webpage calls `127.0.0.1:8765` | `X-VaaniFlow-Token` constant-time check + restrictive CORS | Named-pipe / stdio token passing planned in Phase 6 |
| **Tampering** | Invalid/unexpected settings values injected | Strict Pydantic v2 validation (`extra="forbid"`, enum constraints) | Signed config/integrity checks not needed for local prefs |
| **Repudiation** | Silent cloud call without user awareness | Phase 1 makes zero outbound HTTP calls; privacy_mode defaults to `true` | Phase 4 audit log for outbound AI calls |
| **Info Disclosure** | Secrets or private text leaked in logs or Vite bundle | Log redaction filter, no keys in frontend, `.gitignore` rules | Windows Credential Manager integration in Phase 2 |
| **DoS** | Large payloads or SQLite lock contention on 8 GB RAM host | SQLite WAL + busy_timeout, lightweight dependencies, no AI models loaded | Request body size limits & rate limits in Phase 6 |
| **Elevation** | Over-privileged WebView executes arbitrary shell commands | Minimal Tauri v2 capability JSON + strict CSP | Runtime Tauri audit once native build is available |

