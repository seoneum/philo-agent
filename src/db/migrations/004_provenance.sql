-- Migration: 004_provenance
-- Description: Source tracking and chunk provenance

-- Sources: where content came from
CREATE TABLE IF NOT EXISTS sources (
  source_id TEXT PRIMARY KEY,
  url TEXT NOT NULL UNIQUE,
  title TEXT,
  retrieved_at TEXT DEFAULT (datetime('now')),
  etag TEXT,
  last_modified TEXT,
  cache_path TEXT,
  user_id TEXT DEFAULT 'default'
);

-- Chunks: sections of source content
CREATE TABLE IF NOT EXISTS chunks (
  chunk_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES sources(source_id),
  heading_path TEXT, -- e.g., "Aristotle > Ethics > Virtue"
  para_range TEXT, -- e.g., "1-5"
  url_anchor TEXT, -- e.g., "#section-3"
  content TEXT NOT NULL,
  start_offset INTEGER,
  end_offset INTEGER,
  chunk_index INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Chunk-claim links: which chunk supports which claim
CREATE TABLE IF NOT EXISTS chunk_claims (
  chunk_id TEXT NOT NULL REFERENCES chunks(chunk_id),
  claim_id TEXT NOT NULL REFERENCES claims(claim_id),
  relevance REAL DEFAULT 1.0,
  created_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (chunk_id, claim_id)
);

CREATE INDEX IF NOT EXISTS idx_sources_url ON sources(url);
CREATE INDEX IF NOT EXISTS idx_chunks_source ON chunks(source_id);
CREATE INDEX IF NOT EXISTS idx_chunks_heading ON chunks(heading_path);
CREATE INDEX IF NOT EXISTS idx_chunk_claims_claim ON chunk_claims(claim_id);

INSERT INTO schema_version (version, description) 
VALUES (4, 'Source tracking and chunk provenance');
