import type { IDatabase } from '../ports/database.js';
import { logger } from '../utils/logger.js';

const log = logger.child('embedding-store');

export interface StoredEmbedding {
  id: string;
  sourcePath: string;
  chunkIndex: number;
  chunkText: string;
  chunkHash: string;
  embedding: Float32Array;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface SimilarityResult {
  id: string;
  sourcePath: string;
  chunkIndex: number;
  chunkText: string;
  similarity: number;
  metadata: Record<string, unknown>;
}

export function float32ToBuffer(arr: Float32Array): Buffer {
  return Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
}

export function bufferToFloat32(buf: Buffer): Float32Array {
  const arrayBuffer = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Float32Array(arrayBuffer);
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) {
    throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`);
  }
  
  let dot = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
  if (magnitude === 0) return 0;
  
  return dot / magnitude;
}

export class EmbeddingStore {
  constructor(private db: IDatabase) {}

  upsert(
    id: string,
    sourcePath: string,
    chunkIndex: number,
    chunkText: string,
    chunkHash: string,
    embedding: Float32Array,
    metadata: Record<string, unknown> = {}
  ): void {
    const embeddingBlob = float32ToBuffer(embedding);
    const metadataJson = JSON.stringify(metadata);

    this.db.run(
      `INSERT INTO embeddings (id, source_path, chunk_index, chunk_text, chunk_hash, embedding, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         chunk_text = excluded.chunk_text,
         chunk_hash = excluded.chunk_hash,
         embedding = excluded.embedding,
         metadata = excluded.metadata,
         created_at = datetime('now')`,
      [id, sourcePath, chunkIndex, chunkText, chunkHash, embeddingBlob, metadataJson]
    );
  }

  get(id: string): StoredEmbedding | undefined {
    const row = this.db.queryOne<{
      id: string;
      source_path: string;
      chunk_index: number;
      chunk_text: string;
      chunk_hash: string;
      embedding: Buffer;
      metadata: string;
      created_at: string;
    }>('SELECT * FROM embeddings WHERE id = ?', [id]);

    if (!row) return undefined;

    return {
      id: row.id,
      sourcePath: row.source_path,
      chunkIndex: row.chunk_index,
      chunkText: row.chunk_text,
      chunkHash: row.chunk_hash,
      embedding: bufferToFloat32(row.embedding),
      metadata: JSON.parse(row.metadata),
      createdAt: row.created_at,
    };
  }

  hasHash(sourcePath: string, chunkHash: string): boolean {
    const row = this.db.queryOne<{ cnt: number }>(
      'SELECT COUNT(*) as cnt FROM embeddings WHERE source_path = ? AND chunk_hash = ?',
      [sourcePath, chunkHash]
    );
    return (row?.cnt ?? 0) > 0;
  }

  getAll(): StoredEmbedding[] {
    const rows = this.db.query<{
      id: string;
      source_path: string;
      chunk_index: number;
      chunk_text: string;
      chunk_hash: string;
      embedding: Buffer;
      metadata: string;
      created_at: string;
    }>('SELECT * FROM embeddings');

    return rows.map(row => ({
      id: row.id,
      sourcePath: row.source_path,
      chunkIndex: row.chunk_index,
      chunkText: row.chunk_text,
      chunkHash: row.chunk_hash,
      embedding: bufferToFloat32(row.embedding),
      metadata: JSON.parse(row.metadata),
      createdAt: row.created_at,
    }));
  }

  findSimilar(
    queryEmbedding: Float32Array,
    topK: number = 5,
    threshold: number = 0.4
  ): SimilarityResult[] {
    const allEmbeddings = this.getAll();
    
    const results: SimilarityResult[] = allEmbeddings
      .map(stored => ({
        id: stored.id,
        sourcePath: stored.sourcePath,
        chunkIndex: stored.chunkIndex,
        chunkText: stored.chunkText,
        similarity: cosineSimilarity(queryEmbedding, stored.embedding),
        metadata: stored.metadata,
      }))
      .filter(r => r.similarity >= threshold)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);

    return results;
  }

  deleteBySource(sourcePath: string): number {
    const result = this.db.run(
      'DELETE FROM embeddings WHERE source_path = ?',
      [sourcePath]
    );
    return result.changes;
  }

  count(): number {
    const row = this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM embeddings');
    return row?.cnt ?? 0;
  }
}
