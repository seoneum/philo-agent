-- Migration: 006_embeddings
-- Description: Vector embeddings table for cross-session continuity

CREATE TABLE IF NOT EXISTS embeddings (
  id TEXT PRIMARY KEY,
  source_path TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  chunk_text TEXT NOT NULL,
  chunk_hash TEXT NOT NULL,
  embedding BLOB NOT NULL,
  metadata TEXT DEFAULT '{}',
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(source_path, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_embeddings_source ON embeddings(source_path);
CREATE INDEX IF NOT EXISTS idx_embeddings_hash ON embeddings(chunk_hash);

INSERT INTO schema_version (version, description) 
VALUES (6, 'Vector embeddings table for cross-session continuity');
