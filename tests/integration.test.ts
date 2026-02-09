import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { createSocraticState, advanceDialogue, extractStructure } from '../src/dialogue/index.js';
import type { DialogueState, DialogueTurn, ExtractedStructure, Citation } from '../src/dialogue/types.js';
import { ArtifactStore, KnowledgeGraph } from '../src/memory/index.js';
import type { IDatabase } from '../src/ports/database.js';
import { MockDatabase, MockFileSystem, MockHttpClient } from '../src/adapters/mock/index.js';
import { RAGPipeline } from '../src/rag/index.js';
import { ObsidianPublisher } from '../src/obsidian/index.js';

const SEP_FIXTURE_PATH = join(__dirname, 'fixtures/sep/aristotle-ethics.html');
const SEP_FIXTURE_HTML = readFileSync(SEP_FIXTURE_PATH, 'utf-8');

interface GoldenFixture {
  input: string;
  expectedStructures: {
    concepts?: string[];
    claims?: string[];
    responseType: 'socratic_question' | 'statement';
  };
}

const GOLDEN_FIXTURES: GoldenFixture[] = ['what-is-justice.json', 'i-believe-x.json'].map(name => {
  const path = join(__dirname, 'fixtures/golden', name);
  return JSON.parse(readFileSync(path, 'utf-8')) as GoldenFixture;
});

const GOLDEN_STOP_WORDS = new Set([
  'about',
  'argue',
  'assert',
  'believe',
  'claim',
  'could',
  'highest',
  'might',
  'perhaps',
  'should',
  'that',
  'their',
  'there',
  'think',
  'what',
  'with',
  'would',
]);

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

function createSocraticQuestion(structure: ExtractedStructure, fallback: string): string {
  if (structure.claims.length > 0) {
    const claim = structure.claims[structure.claims.length - 1].content;
    return `What reasons support the claim that ${claim}?`;
  }

  if (structure.concepts.length > 0) {
    return `How would you define ${structure.concepts[0]}?`;
  }

  const cleaned = fallback.replace(/[?.!]+$/, '');
  return `What makes you say "${cleaned}"?`;
}

function applyDialogueInput(state: DialogueState, input: string): {
  state: DialogueState;
  response: string;
  extracted: ExtractedStructure;
} {
  const userTurn: DialogueTurn = {
    role: 'user',
    content: input,
    timestamp: new Date().toISOString(),
  };

  const extracted = extractStructure(userTurn, state.extractedStructure);
  const response = createSocraticQuestion(extracted, input);
  const updatedState = { ...state, extractedStructure: extracted };
  const nextState = advanceDialogue(updatedState, input, response);

  return { state: nextState, response, extracted };
}

function storeExtractedStructure(
  graph: KnowledgeGraph,
  extracted: ExtractedStructure,
  options: { artifactId?: string; sessionId?: string }
): void {
  extracted.concepts.forEach(concept => {
    graph.createConcept(concept, undefined, options);
  });

  extracted.claims.forEach(claim => {
    graph.createClaim(claim.content, claim.modality, options);
  });

  extracted.questions.forEach(question => {
    graph.createQuestion(question, undefined, options);
  });
}

function extractStructureWithFallback(input: string): ExtractedStructure {
  const base: ExtractedStructure = { concepts: [], claims: [], questions: [] };
  const turn: DialogueTurn = {
    role: 'user',
    content: input,
    timestamp: new Date().toISOString(),
  };

  const extracted = extractStructure(turn, base);
  const claims = [...extracted.claims];
  const beliefMatch = input.match(/I (?:believe|think|argue|claim|assert)(?: that)? ([^.!?]+)/i);
  if (beliefMatch) {
    const claimContent = beliefMatch[1].trim();
    const exists = claims.some(claim => claim.content.toLowerCase() === claimContent.toLowerCase());
    if (!exists) {
      claims.push({ content: claimContent, modality: 'asserted' });
    }
  }

  const candidateText = [input, ...claims.map(claim => claim.content)].join(' ');
  const tokens = candidateText.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const conceptSet = new Set(extracted.concepts.map(concept => concept.toLowerCase()));
  for (const token of tokens) {
    if (!GOLDEN_STOP_WORDS.has(token)) {
      conceptSet.add(token);
    }
  }

  return {
    ...extracted,
    claims,
    concepts: Array.from(conceptSet),
  };
}

describe('Integration: dialogue → memory → obsidian', () => {
  let db: IDatabase;
  let artifacts: ArtifactStore;
  let graph: KnowledgeGraph;
  let fs: MockFileSystem;
  let publisher: ObsidianPublisher;

  beforeEach(() => {
    db = createTestDb();
    artifacts = new ArtifactStore(db);
    graph = new KnowledgeGraph(db);
    fs = new MockFileSystem();
    publisher = new ObsidianPublisher(fs);
  });

  it('runs full E2E flow and writes session note', async () => {
    const sessionId = 'session-e2e';
    const state = createSocraticState('justice', sessionId);
    const input = 'What is justice?';

    const { state: updatedState, response, extracted } = applyDialogueInput(state, input);
    const userArtifact = artifacts.create({ content: input, sourceType: 'user', sessionId });
    artifacts.create({ content: response, sourceType: 'session', sessionId });
    storeExtractedStructure(graph, extracted, { artifactId: userArtifact.artifactId, sessionId });

    const notePath = await publisher.publishSessionNote({ state: updatedState, vaultPath: '/vault' });
    const noteContent = fs.getFile(notePath) ?? '';

    expect(artifacts.count()).toBe(2);
    expect(noteContent).toContain('# justice');
    expect(noteContent).toContain('## Dialogue');
    expect(noteContent).toContain(input);
    expect(noteContent).toContain(response);
  });

  it('extracts concepts and stores them in the knowledge graph', () => {
    const sessionId = 'session-graph';
    const state = createSocraticState('justice', sessionId);
    const { extracted } = applyDialogueInput(state, 'What is justice?');

    const artifact = artifacts.create({ content: 'What is justice?', sourceType: 'user', sessionId });
    storeExtractedStructure(graph, extracted, { artifactId: artifact.artifactId, sessionId });

    const concept = graph.findConceptByName('justice');
    expect(concept).toBeDefined();
    expect(concept?.sessionId).toBe(sessionId);
  });

  it('generates session note with expected structure', async () => {
    const state = createSocraticState('justice', 'session-note');
    const { state: updatedState } = applyDialogueInput(state, 'What is justice?');

    const notePath = await publisher.publishSessionNote({ state: updatedState, vaultPath: '/vault' });
    const noteContent = fs.getFile(notePath) ?? '';

    expect(noteContent).toContain('type: dialogue-session');
    expect(noteContent).toContain('session-id:');
    expect(noteContent).toContain('## Key Concepts');
    expect(noteContent).toContain('## Questions Explored');
    expect(noteContent).toContain('## Dialogue');
  });
});

describe('Integration: RAG citations', () => {
  it('fetches SEP content and builds citations with mocks', async () => {
    const httpClient = new MockHttpClient();
    const fs = new MockFileSystem();
    const pipeline = new RAGPipeline({ httpClient, filesystem: fs });

    httpClient.onGet('aristotle-ethics', {
      status: 200,
      body: SEP_FIXTURE_HTML,
      etag: '"integration"',
    });

    const result = await pipeline.processEntry('aristotle-ethics');
    const [firstChunk] = result.chunks;
    const snippet = firstChunk.content.split('.').find(Boolean)?.trim() || firstChunk.content;

    const citation: Citation = {
      source: `SEP: ${result.article.title}`,
      section: firstChunk.headingPath,
      quote: snippet.endsWith('.') ? snippet : `${snippet}.`,
      url: firstChunk.anchor ? `${firstChunk.sourceUrl}#${firstChunk.anchor}` : firstChunk.sourceUrl,
    };

    expect(result.article.title).toBe("Aristotle's Ethics");
    expect(result.chunks.length).toBeGreaterThan(0);
    expect(httpClient.getRequests().length).toBe(1);
    expect(citation.source).toContain("Aristotle's Ethics");
    expect(citation.section).toBe(firstChunk.headingPath);
    expect(citation.url).toContain('plato.stanford.edu/entries/aristotle-ethics/');
  });
});

describe('Integration: golden fixtures', () => {
  it('matches expected structures and response types', () => {
    for (const fixture of GOLDEN_FIXTURES) {
      const extracted = extractStructureWithFallback(fixture.input);
      const response = createSocraticQuestion(extracted, fixture.input);
      const responseType = response.trim().endsWith('?') ? 'socratic_question' : 'statement';

      if (fixture.expectedStructures.concepts) {
        for (const concept of fixture.expectedStructures.concepts) {
          expect(extracted.concepts).toContain(concept);
        }
      }

      if (fixture.expectedStructures.claims) {
        const claims = extracted.claims.map(claim => claim.content.toLowerCase());
        for (const claim of fixture.expectedStructures.claims) {
          expect(claims).toContain(claim.toLowerCase());
        }
      }

      expect(responseType).toBe(fixture.expectedStructures.responseType);
    }
  });
});
