import { randomUUID } from 'crypto';
import { sha256 } from '../utils/hash.js';
import type { IDatabase } from '../ports/database.js';
import { logger } from '../utils/logger.js';

const log = logger.child('artifacts');

export interface Artifact {
  artifactId: string;
  sha256: string;
  createdAt: string;
  sourceType: 'session' | 'sep' | 'user';
  sourceRef?: string;
  content: string;
  contentType: string;
  userId: string;
  sessionId: string;
}

export interface CreateArtifactInput {
  content: string;
  sourceType: 'session' | 'sep' | 'user';
  sourceRef?: string;
  contentType?: string;
  userId?: string;
  sessionId?: string;
}

/**
 * Artifact storage with content-based deduplication
 */
export class ArtifactStore {
  constructor(private db: IDatabase) {}

  /**
   * Create or return existing artifact (content-addressed)
   */
  create(input: CreateArtifactInput): Artifact {
    const hash = sha256(input.content);
    
    // Check for existing artifact with same hash
    const existing = this.db.queryOne<{
      artifact_id: string;
      sha256: string;
      created_at: string;
      source_type: string;
      source_ref: string | null;
      content: string;
      content_type: string;
      user_id: string;
      session_id: string;
    }>('SELECT * FROM artifacts WHERE sha256 = ?', [hash]);

    if (existing) {
      log.debug(`Returning existing artifact for hash ${hash.slice(0, 8)}`);
      return this.rowToArtifact(existing);
    }

    const artifactId = randomUUID();
    
    this.db.run(
      `INSERT INTO artifacts (artifact_id, sha256, source_type, source_ref, content, content_type, user_id, session_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        artifactId,
        hash,
        input.sourceType,
        input.sourceRef ?? null,
        input.content,
        input.contentType ?? 'text/plain',
        input.userId ?? 'default',
        input.sessionId ?? 'default',
      ]
    );

    log.debug(`Created artifact ${artifactId.slice(0, 8)} with hash ${hash.slice(0, 8)}`);

    return this.get(artifactId)!;
  }

  /**
   * Get artifact by ID
   */
  get(artifactId: string): Artifact | undefined {
    const row = this.db.queryOne<any>(
      'SELECT * FROM artifacts WHERE artifact_id = ?',
      [artifactId]
    );
    return row ? this.rowToArtifact(row) : undefined;
  }

  /**
   * Get artifact by content hash
   */
  getByHash(hash: string): Artifact | undefined {
    const row = this.db.queryOne<any>(
      'SELECT * FROM artifacts WHERE sha256 = ?',
      [hash]
    );
    return row ? this.rowToArtifact(row) : undefined;
  }

  /**
   * List artifacts by source type
   */
  listBySource(sourceType: 'session' | 'sep' | 'user'): Artifact[] {
    const rows = this.db.query<any>(
      'SELECT * FROM artifacts WHERE source_type = ? ORDER BY created_at DESC',
      [sourceType]
    );
    return rows.map(r => this.rowToArtifact(r));
  }

  /**
   * Count artifacts
   */
  count(): number {
    const row = this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM artifacts');
    return row?.cnt ?? 0;
  }

  private rowToArtifact(row: any): Artifact {
    return {
      artifactId: row.artifact_id,
      sha256: row.sha256,
      createdAt: row.created_at,
      sourceType: row.source_type,
      sourceRef: row.source_ref ?? undefined,
      content: row.content,
      contentType: row.content_type,
      userId: row.user_id,
      sessionId: row.session_id,
    };
  }
}
