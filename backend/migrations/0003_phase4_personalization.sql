-- VaaniFlow Phase 4 migration (v0003)
-- Adds user-approved correction rules, application writing-mode mappings,
-- and extends personal_dictionary with enable/disable, category, and notes.
-- Strictly preserves existing Phase 1-3 data and sync-ready TEXT PKs / UTC timestamps.

ALTER TABLE personal_dictionary ADD COLUMN category TEXT NOT NULL DEFAULT 'general';
ALTER TABLE personal_dictionary ADD COLUMN enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE personal_dictionary ADD COLUMN notes TEXT;

CREATE TABLE IF NOT EXISTS correction_rules (
    id TEXT PRIMARY KEY,
    wrong_phrase TEXT NOT NULL,
    preferred_text TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'hi-en',
    case_sensitive INTEGER NOT NULL DEFAULT 0,
    priority INTEGER NOT NULL DEFAULT 100,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(wrong_phrase, language)
);

CREATE INDEX IF NOT EXISTS idx_correction_rules_priority
    ON correction_rules(enabled DESC, priority ASC);

CREATE TABLE IF NOT EXISTS app_mode_mappings (
    app_name TEXT PRIMARY KEY,
    writing_mode TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
