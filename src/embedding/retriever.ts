import { Embedder } from './embedder.js';
import { EmbeddingStore, SimilarityResult } from './store.js';
import { logger } from '../utils/logger.js';

const log = logger.child('retriever');

export interface RetrievalOptions {
  topK?: number;
  threshold?: number;
}

export interface RetrievalResult extends SimilarityResult {}

export class Retriever {
  constructor(
    private embedder: Embedder,
    private store: EmbeddingStore
  ) {}

  async retrieve(
    query: string,
    options: RetrievalOptions = {}
  ): Promise<RetrievalResult[]> {
    const { topK = 5, threshold = 0.4 } = options;

    if (!this.embedder.isConfigured()) {
      log.warn('Embedder not configured, returning empty results');
      return [];
    }

    log.debug(`Retrieving for query: "${query.slice(0, 50)}..."`);

    const { embedding } = await this.embedder.embedOne(query);

    const results = this.store.findSimilar(embedding, topK, threshold);

    log.debug(`Found ${results.length} relevant chunks`);
    return results;
  }

  assembleContext(results: RetrievalResult[], maxLength: number = 4000): string {
    const parts: string[] = [];
    let currentLength = 0;

    for (const result of results) {
      const entry = `## ${result.sourcePath} (similarity: ${result.similarity.toFixed(3)})\n\n${result.chunkText}\n`;
      
      if (currentLength + entry.length > maxLength) {
        break;
      }
      
      parts.push(entry);
      currentLength += entry.length;
    }

    return parts.join('\n---\n\n');
  }
}
