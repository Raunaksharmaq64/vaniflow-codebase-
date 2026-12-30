# VaaniFlow — Database Design

## 1. Engine & Storage Location

- **Database:** SQLite 3 (standard library `sqlite3`, zero heavyweight ORM overhead).
- **Default path (Windows):** `%LOCALAPPDATA%\VaaniFlow\vaaniflow.db`
- **Override:** `VAANIFLOW_DATA_DIR` environment variable (used by automated tests for full isolation).

## 2. SQLite Reliability PRAGMAs

Applied on every connection:
- `PRAGMA foreign_keys = ON;`
- `PRAGMA journal_mode = WAL;`
- `PRAGMA busy_timeout = 5000;`
- `PRAGMA synchronous = NORMAL;`

## 3. Entity Overview

```mermaid
erDiagram
    schema_migrations {
        TEXT version PK
        TEXT applied_at
    }
    app_settings {
        TEXT key PK
        TEXT value
        TEXT updated_at
    }
    transcription_history {
        TEXT id PK
        TEXT original_text
        TEXT refined_text
        TEXT detected_language
        TEXT stt_provider
        TEXT refinement_provider
        REAL audio_duration_ms
        REAL processing_duration_ms
        INTEGER word_count
        TEXT created_at
    }
    personal_dictionary {
        TEXT id PK
        TEXT original_word
        TEXT preferred_spelling
        TEXT language
        TEXT created_at
        TEXT updated_at
    }
    usage_events {
        TEXT id PK
        TEXT event_type
        TEXT provider
        REAL processing_duration_ms
        REAL usage_units
        REAL estimated_cost
        TEXT created_at
    }
```

## 4. Phase 1 Implementation Scope

- Versioned migration runner (`0001_initial_schema.sql`) creates all tables above.
- **Active in Phase 1:** `schema_migrations`, `app_settings` (full read/write persistence verified across restarts).
- **Prepared schemas (empty, no fake records):** `transcription_history`, `personal_dictionary`, `usage_events`.

