import type { IDatabase } from '../ports/database.js';
import { logger } from '../utils/logger.js';

const log = logger.child('search');

export interface SearchResult {
  chunkId: string;
  content: string;
  rank: number;
  snippet?: string;
}

/**
 * Full-text search over chunks using FTS5
 */
export class ChunkSearch {
  constructor(private db: IDatabase) {}

  /**
   * Search chunks with FTS5
   */
  search(query: string, limit: number = 10): SearchResult[] {
    if (!query.trim()) {
      return [];
    }

    try {
      const rows = this.db.query<{
        chunk_id: string;
        content: string;
        rank: number;
      }>(
        `SELECT c.chunk_id, c.content, bm25(chunks_fts) as rank
         FROM chunks_fts fts
         JOIN chunks c ON c.rowid = fts.rowid
         WHERE chunks_fts MATCH ?
         ORDER BY rank
         LIMIT ?`,
        [query, limit]
      );

      return rows.map(r => ({
        chunkId: r.chunk_id,
        content: r.content,
        rank: r.rank,
      }));
    } catch (error) {
      log.error('FTS search failed', { error: String(error), query });
      return [];
    }
  }

  /**
   * Search with snippet highlighting
   */
  searchWithSnippets(query: string, limit: number = 10): SearchResult[] {
    if (!query.trim()) {
      return [];
    }

    try {
      const rows = this.db.query<{
        chunk_id: string;
        content: string;
        rank: number;
        snippet: string;
      }>(
        `SELECT c.chunk_id, c.content, bm25(chunks_fts) as rank,
                snippet(chunks_fts, 0, '<mark>', '</mark>', '...', 32) as snippet
         FROM chunks_fts fts
         JOIN chunks c ON c.rowid = fts.rowid
         WHERE chunks_fts MATCH ?
         ORDER BY rank
         LIMIT ?`,
        [query, limit]
      );

      return rows.map(r => ({
        chunkId: r.chunk_id,
        content: r.content,
        rank: r.rank,
        snippet: r.snippet,
      }));
    } catch (error) {
      log.error('FTS search with snippets failed', { error: String(error), query });
      return [];
    }
  }

  /**
   * Rebuild FTS index from chunks table
   */
  rebuild(): void {
    log.info('Rebuilding FTS index');
    this.db.run("INSERT INTO chunks_fts(chunks_fts) VALUES('rebuild')");
    log.info('FTS index rebuilt');
  }

  /**
   * Check FTS index integrity
   */
  checkIntegrity(): boolean {
    try {
      this.db.run("INSERT INTO chunks_fts(chunks_fts) VALUES('integrity-check')");
      return true;
    } catch {
      return false;
    }
  }
}
