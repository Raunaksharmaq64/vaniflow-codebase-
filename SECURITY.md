# Security Policy — VaaniFlow

VaaniFlow handles sensitive voice input and personal text. Security and privacy are foundational architectural constraints.

## Threat Model Summary

See [docs/security/THREAT_MODEL.md](docs/security/THREAT_MODEL.md) for the complete STRIDE-oriented analysis.

Primary threats addressed in Phase 1:
1. **Unauthorized local access** from other browser tabs or local processes targeting `127.0.0.1:8765`.
2. **Accidental secret leakage** via source commits, frontend bundles, or application logs.
3. **Silent cloud egress** of audio or dictated text to external AI providers.
4. **Over-privileged desktop shell** exposing unnecessary filesystem or shell access to the WebView.
5. **Malformed local API requests** causing crashes or unexpected writes.

## Local API Security

- Default host is strictly `127.0.0.1` (loopback only), configurable via `VAANIFLOW_HOST`.
- Default port is `8765`, configurable via `VAANIFLOW_PORT`.
- All `/api/v1/*` endpoints require a per-session authentication token passed in the `X-VaaniFlow-Token` header, verified using constant-time comparison (`hmac.compare_digest`).
- In development mode, if `VAANIFLOW_SESSION_TOKEN` is not provided, the backend generates a cryptographically random 32-byte URL-safe token (`secrets.token_urlsafe(32)`) and writes it with user-scoped path permissions to the app data directory (`%LOCALAPPDATA%\VaaniFlow\session.token`) so the desktop launcher can read it without embedding it in frontend source code.
- `GET /health` returns minimal non-sensitive liveness information only (status, service name, version).
- Restrictive CORS only permits configured local Tauri/Vite dev origins.

## Desktop Application Security

- Tauri v2 capabilities (`desktop/src-tauri/capabilities/default.json`) follow least privilege — only window management and core permissions are granted.
- Content Security Policy (CSP) is enabled in `tauri.conf.json` restricting scripts, styles, and network connections to self and `http://127.0.0.1:8765`.
- No API keys or provider secrets are stored in `desktop/src/` or bundled into Vite output.
- Closing the window hides it to the system tray; quitting explicitly terminates the application.

## Future Audio Privacy Requirements (Phases 2–4)

- **No microphone recording without explicit user action.**
- **No external audio transmission without explicit user consent.**
- **Privacy Mode** must strictly enforce local-only processing and prohibit cloud providers and cloud failover.
- **No raw audio retention by default.** Temporary audio buffers are purged immediately after transcription.

## Credential Management

- Future cloud provider API keys (Groq, Sarvam AI, Gemini) will be stored via Windows Credential Manager (OS-backed secure storage), never in plaintext SQLite rows, `.env` files in version control, or frontend bundles.
- Structured logging applies secret redaction rules matching common key/token header and field names.

## Data Retention Policy

- Phase 1 stores only application preferences in `%LOCALAPPDATA%\VaaniFlow\vaaniflow.db`.
- No telemetry or analytics are transmitted externally.
- Future transcription history and usage tables remain strictly local unless the user explicitly opts into cloud/SaaS features in Phase 8.

## Known Phase 1 Security Limitations

- Local file-based session token delivery relies on Windows user-profile ACLs (`%LOCALAPPDATA%\VaaniFlow`). Hardening via named pipes or Tauri-spawned stdio token injection is planned for Phase 6.
- HTTPS/TLS is not used on loopback `127.0.0.1`; localhost traffic is protected from remote network interception but not from an already-privileged local attacker.
- Native Rust/Tauri binary hardening (code signing, CSP runtime audit) awaits installation of Rust + MSVC Build Tools + Windows SDK.
