-- VaaniFlow initial database schema (v0001)
-- Phase 1 uses schema_migrations and app_settings.
-- Remaining tables are prepared empty for Phases 2-5.

CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transcription_history (
    id TEXT PRIMARY KEY,
    original_text TEXT NOT NULL,
    refined_text TEXT,
    detected_language TEXT,
    stt_provider TEXT,
    refinement_provider TEXT,
    audio_duration_ms REAL,
    processing_duration_ms REAL,
    word_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transcription_history_created_at
    ON transcription_history(created_at DESC);

CREATE TABLE IF NOT EXISTS personal_dictionary (
    id TEXT PRIMARY KEY,
    original_word TEXT NOT NULL,
    preferred_spelling TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'hi-en',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(original_word, language)
);

CREATE TABLE IF NOT EXISTS usage_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    provider TEXT,
    processing_duration_ms REAL,
    usage_units REAL NOT NULL DEFAULT 0,
    estimated_cost REAL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_usage_events_created_at
    ON usage_events(created_at DESC);
