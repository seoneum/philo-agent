-- Migration: 001_schema_version
-- Description: Creates the schema_version table for tracking migrations

CREATE TABLE IF NOT EXISTS schema_version (
  version INTEGER PRIMARY KEY,
  applied_at TEXT DEFAULT (datetime('now')),
  description TEXT NOT NULL
);

-- Insert this migration as the first entry
INSERT INTO schema_version (version, description) 
VALUES (1, 'Initial schema version table');
