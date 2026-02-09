-- Migration: 003_graph
-- Description: Knowledge graph tables

-- Concepts: philosophical terms and ideas
CREATE TABLE IF NOT EXISTS concepts (
  concept_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  definition TEXT,
  artifact_id TEXT REFERENCES artifacts(artifact_id),
  user_id TEXT DEFAULT 'default',
  session_id TEXT DEFAULT 'default',
  created_at TEXT DEFAULT (datetime('now'))
);

-- Claims: assertions with modality
CREATE TABLE IF NOT EXISTS claims (
  claim_id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  modality TEXT NOT NULL CHECK (modality IN ('asserted', 'considered', 'rejected', 'uncertain')),
  artifact_id TEXT REFERENCES artifacts(artifact_id),
  user_id TEXT DEFAULT 'default',
  session_id TEXT DEFAULT 'default',
  created_at TEXT DEFAULT (datetime('now'))
);

-- Arguments: structured reasoning
CREATE TABLE IF NOT EXISTS arguments (
  argument_id TEXT PRIMARY KEY,
  conclusion TEXT NOT NULL,
  premises TEXT, -- JSON array of premise strings
  artifact_id TEXT REFERENCES artifacts(artifact_id),
  user_id TEXT DEFAULT 'default',
  session_id TEXT DEFAULT 'default',
  created_at TEXT DEFAULT (datetime('now'))
);

-- Questions: open inquiries
CREATE TABLE IF NOT EXISTS questions (
  question_id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  resolution_criteria TEXT,
  resolved INTEGER DEFAULT 0,
  artifact_id TEXT REFERENCES artifacts(artifact_id),
  user_id TEXT DEFAULT 'default',
  session_id TEXT DEFAULT 'default',
  created_at TEXT DEFAULT (datetime('now'))
);

-- Graph edges: typed relationships
CREATE TABLE IF NOT EXISTS graph_edges (
  edge_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('concept', 'claim', 'argument', 'question')),
  target_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('concept', 'claim', 'argument', 'question')),
  relation_type TEXT NOT NULL CHECK (relation_type IN ('supports', 'attacks', 'clarifies', 'depends-on', 'analogous-to', 'answers')),
  weight REAL DEFAULT 1.0,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_concepts_name ON concepts(name);
CREATE INDEX IF NOT EXISTS idx_claims_modality ON claims(modality);
CREATE INDEX IF NOT EXISTS idx_edges_source ON graph_edges(source_id, source_type);
CREATE INDEX IF NOT EXISTS idx_edges_target ON graph_edges(target_id, target_type);
CREATE INDEX IF NOT EXISTS idx_edges_relation ON graph_edges(relation_type);

INSERT INTO schema_version (version, description) 
VALUES (3, 'Knowledge graph tables');
