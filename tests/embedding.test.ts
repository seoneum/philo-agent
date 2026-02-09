import { describe, it, expect, beforeEach } from 'vitest';
import { chunkMarkdown, chunkTypeScript, chunkFile } from '../src/embedding/chunker.js';
import { 
  EmbeddingStore, 
  float32ToBuffer, 
  bufferToFloat32, 
  cosineSimilarity 
} from '../src/embedding/store.js';
import { Embedder } from '../src/embedding/embedder.js';
import { Retriever } from '../src/embedding/retriever.js';
import { MockDatabase } from '../src/adapters/mock/mock-database.js';
import type { IDatabase } from '../src/ports/database.js';

const TEST_MARKDOWN = `# Test Document

## Introduction

This is the introduction section with some philosophical content about virtue and ethics.

## Main Argument

### Premise One

The first premise states that virtue is knowledge.

### Premise Two

The second premise follows from the first.

## Conclusion

Therefore, we conclude that virtue can be taught.
`;

const TEST_TYPESCRIPT = `
export interface Concept {
  id: string;
  name: string;
}

export function createConcept(name: string): Concept {
  return { id: crypto.randomUUID(), name };
}

export class ConceptManager {
  private concepts: Map<string, Concept> = new Map();

  add(concept: Concept): void {
    this.concepts.set(concept.id, concept);
  }

  get(id: string): Concept | undefined {
    return this.concepts.get(id);
  }
}
`;

describe('Chunker', () => {
  describe('chunkMarkdown', () => {
    it('splits by h2/h3 headings', () => {
      const chunks = chunkMarkdown(TEST_MARKDOWN, 'test.md');
      expect(chunks.length).toBeGreaterThan(1);
    });

    it('includes heading metadata', () => {
      const chunks = chunkMarkdown(TEST_MARKDOWN, 'test.md');
      const introChunk = chunks.find(c => c.metadata.heading === 'Introduction');
      expect(introChunk).toBeDefined();
    });

    it('generates deterministic chunk IDs', () => {
      const chunks1 = chunkMarkdown(TEST_MARKDOWN, 'test.md');
      const chunks2 = chunkMarkdown(TEST_MARKDOWN, 'test.md');
      expect(chunks1[0].id).toBe(chunks2[0].id);
    });

    it('generates deterministic hashes', () => {
      const chunks1 = chunkMarkdown(TEST_MARKDOWN, 'test.md');
      const chunks2 = chunkMarkdown(TEST_MARKDOWN, 'test.md');
      expect(chunks1[0].hash).toBe(chunks2[0].hash);
    });
  });

  describe('chunkTypeScript', () => {
    it('splits by declarations', () => {
      const chunks = chunkTypeScript(TEST_TYPESCRIPT, 'test.ts');
      expect(chunks.length).toBeGreaterThan(1);
    });

    it('captures function and class names', () => {
      const chunks = chunkTypeScript(TEST_TYPESCRIPT, 'test.ts');
      const names = chunks.map(c => c.metadata.heading);
      expect(names).toContain('createConcept');
      expect(names).toContain('ConceptManager');
    });
  });

  describe('chunkFile', () => {
    it('auto-detects markdown', () => {
      const chunks = chunkFile(TEST_MARKDOWN, 'doc.md');
      expect(chunks[0].metadata.fileType).toBe('markdown');
    });

    it('auto-detects typescript', () => {
      const chunks = chunkFile(TEST_TYPESCRIPT, 'code.ts');
      expect(chunks[0].metadata.fileType).toBe('typescript');
    });

    it('handles unknown extensions', () => {
      const chunks = chunkFile('some content', 'file.xyz');
      expect(chunks.length).toBe(1);
      expect(chunks[0].metadata.fileType).toBe('unknown');
    });
  });
});

describe('Embedding Storage', () => {
  describe('float32 conversion', () => {
    it('round-trips Float32Array correctly', () => {
      const original = new Float32Array([0.1, 0.2, 0.3, -0.5, 1.0]);
      const buffer = float32ToBuffer(original);
      const restored = bufferToFloat32(buffer);
      
      expect(restored.length).toBe(original.length);
      for (let i = 0; i < original.length; i++) {
        expect(restored[i]).toBeCloseTo(original[i], 5);
      }
    });

    it('handles 1024-dimension vectors', () => {
      const original = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        original[i] = Math.random() * 2 - 1;
      }
      
      const buffer = float32ToBuffer(original);
      expect(buffer.length).toBe(1024 * 4);
      
      const restored = bufferToFloat32(buffer);
      expect(restored.length).toBe(1024);
    });
  });

  describe('cosineSimilarity', () => {
    it('returns 1.0 for identical vectors', () => {
      const vec = new Float32Array([0.5, 0.5, 0.5]);
      expect(cosineSimilarity(vec, vec)).toBeCloseTo(1.0, 5);
    });

    it('returns ~0 for orthogonal vectors', () => {
      const a = new Float32Array([1, 0, 0]);
      const b = new Float32Array([0, 1, 0]);
      expect(cosineSimilarity(a, b)).toBeCloseTo(0, 5);
    });

    it('returns -1 for opposite vectors', () => {
      const a = new Float32Array([1, 0, 0]);
      const b = new Float32Array([-1, 0, 0]);
      expect(cosineSimilarity(a, b)).toBeCloseTo(-1, 5);
    });

    it('throws on mismatched lengths', () => {
      const a = new Float32Array([1, 2, 3]);
      const b = new Float32Array([1, 2]);
      expect(() => cosineSimilarity(a, b)).toThrow();
    });
  });
});

describe('EmbeddingStore', () => {
  let db: IDatabase;
  let store: EmbeddingStore;

  beforeEach(() => {
    db = new MockDatabase();
    db.exec(`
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
    `);
    store = new EmbeddingStore(db);
  });

  it('stores and retrieves embeddings', () => {
    const embedding = new Float32Array([0.1, 0.2, 0.3]);
    store.upsert('id1', 'test.md', 0, 'chunk text', 'hash123', embedding, { heading: 'Test' });
    
    const stored = store.get('id1');
    expect(stored).toBeDefined();
    expect(stored!.sourcePath).toBe('test.md');
    expect(stored!.chunkText).toBe('chunk text');
    expect(stored!.embedding.length).toBe(3);
  });

  it('checks hash existence', () => {
    const embedding = new Float32Array([0.1, 0.2]);
    store.upsert('id1', 'test.md', 0, 'text', 'hash123', embedding);
    
    expect(store.hasHash('test.md', 'hash123')).toBe(true);
    expect(store.hasHash('test.md', 'different')).toBe(false);
  });

  it('finds similar embeddings', () => {
    store.upsert('id1', 'a.md', 0, 'text a', 'h1', new Float32Array([1, 0, 0]));
    store.upsert('id2', 'b.md', 0, 'text b', 'h2', new Float32Array([0.9, 0.1, 0]));
    store.upsert('id3', 'c.md', 0, 'text c', 'h3', new Float32Array([0, 1, 0]));

    const results = store.findSimilar(new Float32Array([1, 0, 0]), 2, 0.5);
    
    expect(results.length).toBe(2);
    expect(results[0].id).toBe('id1');
    expect(results[0].similarity).toBeCloseTo(1.0, 2);
  });

  it('respects threshold in findSimilar', () => {
    store.upsert('id1', 'a.md', 0, 'text', 'h1', new Float32Array([1, 0]));
    store.upsert('id2', 'b.md', 0, 'text', 'h2', new Float32Array([0, 1]));

    const results = store.findSimilar(new Float32Array([1, 0]), 10, 0.9);
    expect(results.length).toBe(1);
  });
});

describe('Embedder', () => {
  it('returns empty embeddings when not configured', async () => {
    const embedder = new Embedder({ apiKey: '' });
    expect(embedder.isConfigured()).toBe(false);
    
    const results = await embedder.embed(['test']);
    expect(results.length).toBe(1);
    expect(results[0].embedding.length).toBe(1024);
  });

  it('reports correct dimensions', () => {
    const embedder = new Embedder({ dimensions: 512 });
    expect(embedder.getDimensions()).toBe(512);
  });
});

describe('Retriever', () => {
  let db: IDatabase;
  let store: EmbeddingStore;
  let embedder: Embedder;
  let retriever: Retriever;

  beforeEach(() => {
    db = new MockDatabase();
    db.exec(`
      CREATE TABLE embeddings (
        id TEXT PRIMARY KEY,
        source_path TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        chunk_text TEXT NOT NULL,
        chunk_hash TEXT NOT NULL,
        embedding BLOB NOT NULL,
        metadata TEXT DEFAULT '{}',
        created_at TEXT DEFAULT (datetime('now'))
      );
    `);
    store = new EmbeddingStore(db);
    embedder = new Embedder({ apiKey: '' });
    retriever = new Retriever(embedder, store);
  });

  it('returns empty results when embedder not configured', async () => {
    const results = await retriever.retrieve('test query');
    expect(results).toEqual([]);
  });

  it('assembles context from results', () => {
    const results = [
      { id: '1', sourcePath: 'a.md', chunkIndex: 0, chunkText: 'First chunk', similarity: 0.9, metadata: {} },
      { id: '2', sourcePath: 'b.md', chunkIndex: 0, chunkText: 'Second chunk', similarity: 0.8, metadata: {} },
    ];
    
    const context = retriever.assembleContext(results);
    expect(context).toContain('a.md');
    expect(context).toContain('First chunk');
    expect(context).toContain('0.900');
  });
});
