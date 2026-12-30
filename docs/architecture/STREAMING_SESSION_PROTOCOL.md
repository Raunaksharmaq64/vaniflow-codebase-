# VaaniFlow — Streaming Session Protocol (v1, Phase 7.4)

All endpoints require header `X-VaaniFlow-Token: <session-token>`.

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/v1/live/sessions` | Create a new session (`model_id`, `language`, `profile_id`). Returns `201`. |
| `GET` | `/api/v1/live/sessions/{session_id}` | Read current session state, `last_seq`, `committed_text`. |
| `POST` | `/api/v1/live/sessions/{session_id}/segments?seq=N&sample_offset=M&is_final=false&vad_filter=true` | Submit raw WAV/PCM audio segment. Returns `{ session_id, seq, delta_text, committed_text, status, processing_duration_ms, real_time_factor }`. |
| `POST` | `/api/v1/live/sessions/{session_id}/finalize` | Mark session completed and return final reconciled state. Returns `409` if already cancelled. |
| `POST` | `/api/v1/live/sessions/{session_id}/cancel` | Cancel session immediately and reject any subsequent segment or finalize calls (`409`). |

## Error Semantics
- `401 Unauthorized`: missing or invalid `X-VaaniFlow-Token`.
- `404 Not Found`: unknown `session_id`.
- `409 Conflict`: duplicate/out-of-order `seq`, non-monotonic `sample_offset`, cancelled/completed session, or uninstalled model.
- `413 Content Too Large`: audio segment exceeds `MAX_AUDIO_BYTES`.
- `422 Unprocessable Content`: empty or malformed audio payload.
