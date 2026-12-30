# VaaniFlow — Local API Contract (v1)

## 1. Base URL & Security

- **Default Base URL:** `http://127.0.0.1:8765`
- **Authentication:** All `/api/v1/*` endpoints require header `X-VaaniFlow-Token: <session-token>`.
  - `GET /health` is unauthenticated and returns non-sensitive liveness metadata only.
  - Missing or invalid tokens return HTTP `401 Unauthorized`.

## 2. Standard Error Envelope

```json
{
  "error": {
    "code": "unauthorized",
    "message": "Invalid or missing session token.",
    "details": null
  }
}
```

## 3. Endpoints

### `GET /health`
Returns backend liveness status.

```json
{
  "status": "ok",
  "service": "vaaniflow-backend",
  "version": "0.1.0",
  "phase": "phase-1"
}
```

### `GET /api/v1/system/status` (Auth required)
Returns real runtime, OS, database readiness, and provider configuration counts. Never fabricates CPU/RAM/latency telemetry.

### `GET /api/v1/settings` (Auth required)
Returns persisted application settings (`theme`, `language`, `transcription_mode`, `shortcut_hotkey`, `privacy_mode`, `auto_insert_enabled`, `retain_history`, `audio_retention`).

### `PATCH /api/v1/settings` (Auth required)
Partially updates validated settings and persists them to SQLite. Unknown keys or invalid enum values return HTTP `422 Unprocessable Entity`.

### `GET /api/v1/providers/status` (Auth required)
Returns honest availability status for all registered STT and AI refinement provider stubs. In Phase 1, all providers report `configured: false` and `status: "not_implemented"`.

