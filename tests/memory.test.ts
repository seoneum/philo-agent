import { describe, it, expect, beforeEach } from 'vitest';
import { MockDatabase } from '../src/adapters/mock/mock-database.js';
import type { IDatabase } from '../src/ports/database.js';
import { ArtifactStore } from '../src/memory/artifacts.js';
import { KnowledgeGraph } from '../src/memory/graph.js';
import { ProvenanceStore } from '../src/memory/provenance.js';
import { ChunkSearch } from '../src/memory/search.js';

function createTestDb(): IDatabase {
  const db = new MockDatabase();
  db.exec(`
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

    CREATE TABLE IF NOT EXISTS concepts (
      concept_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      definition TEXT,
      artifact_id TEXT REFERENCES artifacts(artifact_id),
      user_id TEXT DEFAULT 'default',
      session_id TEXT DEFAULT 'default',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS claims (
      claim_id TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      modality TEXT NOT NULL CHECK (modality IN ('asserted', 'considered', 'rejected', 'uncertain')),
      artifact_id TEXT REFERENCES artifacts(artifact_id),
      user_id TEXT DEFAULT 'default',
      session_id TEXT DEFAULT 'default',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS arguments (
      argument_id TEXT PRIMARY KEY,
      conclusion TEXT NOT NULL,
      premises TEXT,
      artifact_id TEXT REFERENCES artifacts(artifact_id),
      user_id TEXT DEFAULT 'default',
      session_id TEXT DEFAULT 'default',
      created_at TEXT DEFAULT (datetime('now'))
    );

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

    CREATE TABLE IF NOT EXISTS chunks (
      chunk_id TEXT PRIMARY KEY,
      source_id TEXT NOT NULL REFERENCES sources(source_id),
      heading_path TEXT,
      para_range TEXT,
      url_anchor TEXT,
      content TEXT NOT NULL,
      start_offset INTEGER,
      end_offset INTEGER,
      chunk_index INTEGER NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS chunk_claims (
      chunk_id TEXT NOT NULL REFERENCES chunks(chunk_id),
      claim_id TEXT NOT NULL REFERENCES claims(claim_id),
      relevance REAL DEFAULT 1.0,
      created_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (chunk_id, claim_id)
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
      content,
      content='chunks',
      content_rowid='rowid'
    );

    CREATE TRIGGER IF NOT EXISTS chunks_ai AFTER INSERT ON chunks BEGIN
      INSERT INTO chunks_fts(rowid, content) VALUES (new.rowid, new.content);
    END;

    CREATE TRIGGER IF NOT EXISTS chunks_ad AFTER DELETE ON chunks BEGIN
      INSERT INTO chunks_fts(chunks_fts, rowid, content) VALUES('delete', old.rowid, old.content);
    END;

    CREATE TRIGGER IF NOT EXISTS chunks_au AFTER UPDATE ON chunks BEGIN
      INSERT INTO chunks_fts(chunks_fts, rowid, content) VALUES('delete', old.rowid, old.content);
      INSERT INTO chunks_fts(rowid, content) VALUES (new.rowid, new.content);
    END;
  `);
  return db;
}

describe('Memory: artifacts', () => {
  let db: IDatabase;
  let store: ArtifactStore;

  beforeEach(() => {
    db = createTestDb();
    store = new ArtifactStore(db);
  });

  it('creates artifacts and deduplicates by content hash', () => {
    const first = store.create({ content: 'Socratic content', sourceType: 'session' });
    const second = store.create({ content: 'Socratic content', sourceType: 'user' });

    expect(first.artifactId).toBe(second.artifactId);
    expect(first.sha256).toBe(second.sha256);
    expect(store.count()).toBe(1);

    const fetched = store.getByHash(first.sha256);
    expect(fetched?.content).toBe('Socratic content');
  });
});

describe('Memory: knowledge graph', () => {
  let db: IDatabase;
  let graph: KnowledgeGraph;

  beforeEach(() => {
    db = createTestDb();
    graph = new KnowledgeGraph(db);
  });

  it('creates and retrieves all node types', () => {
    const concept = graph.createConcept('Virtue', 'Excellence of character');
    const claim = graph.createClaim('Virtue is knowledge', 'asserted');
    const argument = graph.createArgument('Virtue can be taught', ['Virtue is knowledge']);
    const question = graph.createQuestion('What is virtue?', 'Provide a definition');

    expect(graph.getConcept(concept.conceptId)?.name).toBe('Virtue');
    expect(graph.findConceptByName('Virtue')?.conceptId).toBe(concept.conceptId);
    expect(graph.getClaim(claim.claimId)?.modality).toBe('asserted');
    expect(graph.listClaimsByModality('asserted').length).toBe(1);
    expect(graph.getArgument(argument.argumentId)?.premises).toEqual(['Virtue is knowledge']);
    expect(graph.getQuestion(question.questionId)?.content).toBe('What is virtue?');
  });

  it('creates edges with typed relations', () => {
    const claim = graph.createClaim('Virtue is knowledge', 'asserted');
    const question = graph.createQuestion('What is virtue?');
    const edge = graph.createEdge(claim.claimId, 'claim', question.questionId, 'question', 'answers', 0.9);

    const fetched = graph.getEdge(edge.edgeId);
    expect(fetched?.relationType).toBe('answers');
    expect(graph.getEdgesFrom(claim.claimId).length).toBe(1);
    expect(graph.getEdgesTo(question.questionId).length).toBe(1);
    expect(graph.getEdgesByRelation('answers').length).toBe(1);
  });
});

describe('Memory: provenance', () => {
  let db: IDatabase;
  let provenance: ProvenanceStore;
  let graph: KnowledgeGraph;

  beforeEach(() => {
    db = createTestDb();
    provenance = new ProvenanceStore(db);
    graph = new KnowledgeGraph(db);
  });

  it('tracks sources and chunks', () => {
    const source = provenance.createSource('https://example.com/ethics', { title: 'Ethics' });
    const fetched = provenance.getSourceByUrl('https://example.com/ethics');
    expect(fetched?.sourceId).toBe(source.sourceId);

    const chunk = provenance.createChunk(source.sourceId, 'Virtue is a mean.', 0, {
      headingPath: 'Ethics > Virtue',
      paraRange: '1-2',
    });

    const chunks = provenance.getChunksBySource(source.sourceId);
    expect(chunks.length).toBe(1);
    expect(chunks[0].chunkId).toBe(chunk.chunkId);
  });

  it('links chunks to claims', () => {
    const source = provenance.createSource('https://example.com/virtue');
    const chunk = provenance.createChunk(source.sourceId, 'Virtue is knowledge.', 0);
    const claim = graph.createClaim('Virtue is knowledge', 'asserted');

    provenance.linkChunkToClaim(chunk.chunkId, claim.claimId, 0.8);

    const linked = provenance.getChunksForClaim(claim.claimId);
    expect(linked.length).toBe(1);
    expect(linked[0].relevance).toBeCloseTo(0.8, 2);
    expect(provenance.getClaimsForChunk(chunk.chunkId)).toEqual([claim.claimId]);
  });
});

describe('Memory: FTS search', () => {
  let db: IDatabase;
  let provenance: ProvenanceStore;
  let search: ChunkSearch;

  beforeEach(() => {
    db = createTestDb();
    provenance = new ProvenanceStore(db);
    search = new ChunkSearch(db);
  });

  it('searches chunks and returns ranked results', () => {
    const source = provenance.createSource('https://example.com/ftstest');
    provenance.createChunk(source.sourceId, 'Virtue is a kind of knowledge.', 0);
    provenance.createChunk(source.sourceId, 'Justice is a virtue.', 1);

    const results = search.search('virtue', 5);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].content.toLowerCase()).toContain('virtue');
  });

  it('returns snippets with highlights', () => {
    const source = provenance.createSource('https://example.com/snippets');
    provenance.createChunk(source.sourceId, 'Knowledge and virtue are connected.', 0);

    const results = search.searchWithSnippets('virtue', 5);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].snippet).toContain('<mark>');
  });
});
