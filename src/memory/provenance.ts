import { sha256 } from '../utils/hash.js';
import type { IDatabase } from '../ports/database.js';

export interface Source {
  sourceId: string;
  url: string;
  title?: string;
  retrievedAt: string;
  etag?: string;
  lastModified?: string;
  cachePath?: string;
  userId: string;
}

export interface Chunk {
  chunkId: string;
  sourceId: string;
  headingPath?: string;
  paraRange?: string;
  urlAnchor?: string;
  content: string;
  startOffset?: number;
  endOffset?: number;
  chunkIndex: number;
  createdAt: string;
}

/**
 * Provenance tracking for sources and chunks
 */
export class ProvenanceStore {
  constructor(private db: IDatabase) {}

  // === Sources ===

  createSource(url: string, options: { title?: string; etag?: string; lastModified?: string; cachePath?: string; userId?: string } = {}): Source {
    const sourceId = sha256(url).slice(0, 16);
    
    // Upsert: update if exists
    this.db.run(
      `INSERT INTO sources (source_id, url, title, etag, last_modified, cache_path, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(url) DO UPDATE SET
         title = excluded.title,
         etag = excluded.etag,
         last_modified = excluded.last_modified,
         cache_path = excluded.cache_path,
         retrieved_at = datetime('now')`,
      [sourceId, url, options.title ?? null, options.etag ?? null, options.lastModified ?? null, options.cachePath ?? null, options.userId ?? 'default']
    );

    return this.getSource(sourceId)!;
  }

  getSource(sourceId: string): Source | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM sources WHERE source_id = ?', [sourceId]);
    if (!row) return undefined;
    return {
      sourceId: row.source_id,
      url: row.url,
      title: row.title ?? undefined,
      retrievedAt: row.retrieved_at,
      etag: row.etag ?? undefined,
      lastModified: row.last_modified ?? undefined,
      cachePath: row.cache_path ?? undefined,
      userId: row.user_id,
    };
  }

  getSourceByUrl(url: string): Source | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM sources WHERE url = ?', [url]);
    if (!row) return undefined;
    return this.getSource(row.source_id);
  }

  // === Chunks ===

  createChunk(sourceId: string, content: string, chunkIndex: number, options: { headingPath?: string; paraRange?: string; urlAnchor?: string; startOffset?: number; endOffset?: number } = {}): Chunk {
    const chunkId = sha256(`${sourceId}::${chunkIndex}`).slice(0, 16);
    
    this.db.run(
      `INSERT INTO chunks (chunk_id, source_id, heading_path, para_range, url_anchor, content, start_offset, end_offset, chunk_index)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(chunk_id) DO UPDATE SET
         content = excluded.content,
         heading_path = excluded.heading_path`,
      [chunkId, sourceId, options.headingPath ?? null, options.paraRange ?? null, options.urlAnchor ?? null, content, options.startOffset ?? null, options.endOffset ?? null, chunkIndex]
    );

    return this.getChunk(chunkId)!;
  }

  getChunk(chunkId: string): Chunk | undefined {
    const row = this.db.queryOne<any>('SELECT * FROM chunks WHERE chunk_id = ?', [chunkId]);
    if (!row) return undefined;
    return {
      chunkId: row.chunk_id,
      sourceId: row.source_id,
      headingPath: row.heading_path ?? undefined,
      paraRange: row.para_range ?? undefined,
      urlAnchor: row.url_anchor ?? undefined,
      content: row.content,
      startOffset: row.start_offset ?? undefined,
      endOffset: row.end_offset ?? undefined,
      chunkIndex: row.chunk_index,
      createdAt: row.created_at,
    };
  }

  getChunksBySource(sourceId: string): Chunk[] {
    const rows = this.db.query<any>('SELECT * FROM chunks WHERE source_id = ? ORDER BY chunk_index', [sourceId]);
    return rows.map(r => this.getChunk(r.chunk_id)!);
  }

  // === Chunk-Claim Links ===

  linkChunkToClaim(chunkId: string, claimId: string, relevance: number = 1.0): void {
    this.db.run(
      `INSERT INTO chunk_claims (chunk_id, claim_id, relevance)
       VALUES (?, ?, ?)
       ON CONFLICT(chunk_id, claim_id) DO UPDATE SET relevance = excluded.relevance`,
      [chunkId, claimId, relevance]
    );
  }

  getChunksForClaim(claimId: string): Array<{ chunk: Chunk; relevance: number }> {
    const rows = this.db.query<any>(
      `SELECT c.*, cc.relevance 
       FROM chunks c 
       JOIN chunk_claims cc ON c.chunk_id = cc.chunk_id 
       WHERE cc.claim_id = ?
       ORDER BY cc.relevance DESC`,
      [claimId]
    );
    return rows.map(r => ({
      chunk: this.getChunk(r.chunk_id)!,
      relevance: r.relevance,
    }));
  }

  getClaimsForChunk(chunkId: string): string[] {
    const rows = this.db.query<{ claim_id: string }>('SELECT claim_id FROM chunk_claims WHERE chunk_id = ?', [chunkId]);
    return rows.map(r => r.claim_id);
  }
}
