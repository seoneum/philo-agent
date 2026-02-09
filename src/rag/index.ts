import type { IHttpClient } from '../ports/http-client.js';
import type { IFileSystem } from '../ports/filesystem.js';
import { SEPFetcher } from './fetcher.js';
import { parseSEPArticle, type ParsedArticle } from './parser.js';
import { chunkSEPArticle, type SEPChunk } from './chunker.js';
import { SEPCache } from './cache.js';
import { logger } from '../utils/logger.js';

const log = logger.child('rag-pipeline');

export { SEPFetcher, type FetchResult, type FetcherOptions } from './fetcher.js';
export { parseSEPArticle, type ParsedArticle, type ArticleSection } from './parser.js';
export { chunkSEPArticle, mergeSmallChunks, type SEPChunk, type ChunkerOptions } from './chunker.js';
export { SEPCache, type CacheEntry, type CacheOptions } from './cache.js';

export interface RAGPipelineOptions {
  httpClient: IHttpClient;
  filesystem: IFileSystem;
}

export class RAGPipeline {
  private fetcher: SEPFetcher;
  private cache: SEPCache;

  constructor(options: RAGPipelineOptions) {
    this.fetcher = new SEPFetcher(options.httpClient);
    this.cache = new SEPCache(options.filesystem);
  }

  async processEntry(slug: string): Promise<{ article: ParsedArticle; chunks: SEPChunk[] }> {
    const url = SEPFetcher.buildEntryUrl(slug);
    log.info(`Processing SEP entry: ${slug}`);

    let html: string;
    
    const cached = await this.cache.get(url);
    if (cached) {
      html = cached.html;
      log.debug('Using cached version');
    } else {
      const result = await this.fetcher.fetch(url);
      html = result.html;
      await this.cache.set(url, html, { 
        etag: result.etag, 
        lastModified: result.lastModified 
      });
    }

    const article = parseSEPArticle(html);
    const chunks = chunkSEPArticle(article, url);

    log.info(`Processed ${slug}: ${chunks.length} chunks`);
    return { article, chunks };
  }
}
