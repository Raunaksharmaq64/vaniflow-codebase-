-- VaaniFlow Phase 2 migration (v0002)
-- Extends transcription_history with session metadata, model tracking,
-- edited transcript separation, status, and filter indexes.
-- Preserves any existing rows and sync-ready TEXT primary keys / UTC ISO timestamps.

ALTER TABLE transcription_history ADD COLUMN session_id TEXT;
ALTER TABLE transcription_history ADD COLUMN edited_text TEXT;
ALTER TABLE transcription_history ADD COLUMN requested_language TEXT;
ALTER TABLE transcription_history ADD COLUMN model_id TEXT;
ALTER TABLE transcription_history ADD COLUMN model_revision TEXT;
ALTER TABLE transcription_history ADD COLUMN completed_at TEXT;
ALTER TABLE transcription_history ADD COLUMN status TEXT NOT NULL DEFAULT 'completed';
ALTER TABLE transcription_history ADD COLUMN error_category TEXT;
ALTER TABLE transcription_history ADD COLUMN privacy_mode INTEGER NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_transcription_history_language
    ON transcription_history(detected_language);

CREATE INDEX IF NOT EXISTS idx_transcription_history_model
    ON transcription_history(model_id);
