-- Migration: 002_artifacts
-- Description: Append-only artifact storage

CREATE TABLE IF NOT EXISTS artifacts (
  artifact_id TEXT PRIMARY KEY,
  sha256 TEXT NOT NULL UNIQUE,
  created_at TEXT DEFAULT (datetime('now')),
  source_type TEXT NOT NULL CHECK (source_type IN ('session', 'sep', 'user')),
  source_ref TEXT,
  content TEXT NOT NULL,
  content_type TEXT DEFAULT 'text/plain',
  user_id TEXT DEFAULT 'default',
  session_id TEXT DEFAULT 'default'
);

CREATE INDEX IF NOT EXISTS idx_artifacts_sha256 ON artifacts(sha256);
CREATE INDEX IF NOT EXISTS idx_artifacts_source_type ON artifacts(source_type);
CREATE INDEX IF NOT EXISTS idx_artifacts_session ON artifacts(session_id);

INSERT INTO schema_version (version, description) 
VALUES (2, 'Append-only artifact storage');
