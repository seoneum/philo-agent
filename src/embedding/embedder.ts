import { NetworkError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const log = logger.child('embedder');

export interface EmbeddingResult {
  embedding: Float32Array;
  tokenCount: number;
}

export interface EmbedderOptions {
  apiKey?: string;
  model?: string;
  dimensions?: number;
  baseUrl?: string;
}

const DEFAULT_MODEL = 'text-embedding-3-large';
const DEFAULT_DIMENSIONS = 1024;
const DEFAULT_BASE_URL = 'https://api.openai.com/v1';

export class Embedder {
  private apiKey: string;
  private model: string;
  private dimensions: number;
  private baseUrl: string;

  constructor(options: EmbedderOptions = {}) {
    this.apiKey = options.apiKey || process.env.OPENAI_API_KEY || '';
    this.model = options.model || DEFAULT_MODEL;
    this.dimensions = options.dimensions || DEFAULT_DIMENSIONS;
    this.baseUrl = options.baseUrl || DEFAULT_BASE_URL;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async embed(texts: string[]): Promise<EmbeddingResult[]> {
    if (!this.isConfigured()) {
      log.warn('OPENAI_API_KEY not configured, returning empty embeddings');
      return texts.map(() => ({
        embedding: new Float32Array(this.dimensions),
        tokenCount: 0,
      }));
    }

    if (texts.length === 0) {
      return [];
    }

    log.debug(`Embedding ${texts.length} texts with ${this.model}`);

    try {
      const response = await fetch(`${this.baseUrl}/embeddings`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          input: texts,
          dimensions: this.dimensions,
          encoding_format: 'float',
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new NetworkError(
          `OpenAI API error: ${response.status} ${errorText}`,
          `${this.baseUrl}/embeddings`,
          response.status
        );
      }

      const data = await response.json() as {
        data: Array<{ embedding: number[]; index: number }>;
        usage: { prompt_tokens: number; total_tokens: number };
      };

      const sorted = data.data.sort((a, b) => a.index - b.index);
      
      return sorted.map((item) => ({
        embedding: new Float32Array(item.embedding),
        tokenCount: Math.ceil(data.usage.prompt_tokens / texts.length),
      }));
    } catch (error) {
      if (error instanceof NetworkError) throw error;
      log.error('Embedding failed', { error: String(error) });
      throw new NetworkError(
        `Failed to generate embeddings: ${error}`,
        `${this.baseUrl}/embeddings`
      );
    }
  }

  async embedOne(text: string): Promise<EmbeddingResult> {
    const results = await this.embed([text]);
    return results[0];
  }

  getDimensions(): number {
    return this.dimensions;
  }
}

export function createEmbedder(options?: EmbedderOptions): Embedder {
  return new Embedder(options);
}
