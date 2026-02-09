import type { IHttpClient } from '../ports/http-client.js';
import { NetworkError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const log = logger.child('sep-fetcher');

// SEP robots.txt requires crawl-delay: 5 seconds
const SEP_CRAWL_DELAY_MS = 5000;
const SEP_BASE_URL = 'https://plato.stanford.edu';

export interface FetchResult {
  html: string;
  url: string;
  etag?: string;
  lastModified?: string;
  fromCache: boolean;
}

export interface FetcherOptions {
  /** Crawl delay in ms (default: 5000 per SEP robots.txt) */
  crawlDelay?: number;
  /** Request timeout in ms */
  timeout?: number;
  /** Maximum retries on failure */
  maxRetries?: number;
}

/**
 * SEP-compliant fetcher with rate limiting and caching
 */
export class SEPFetcher {
  private lastFetchTime = 0;
  private crawlDelay: number;
  private timeout: number;
  private maxRetries: number;

  constructor(
    private httpClient: IHttpClient,
    options: FetcherOptions = {}
  ) {
    this.crawlDelay = options.crawlDelay ?? SEP_CRAWL_DELAY_MS;
    this.timeout = options.timeout ?? 30000;
    this.maxRetries = options.maxRetries ?? 3;
  }

  /**
   * Wait for crawl delay
   */
  private async respectCrawlDelay(): Promise<void> {
    const elapsed = Date.now() - this.lastFetchTime;
    if (elapsed < this.crawlDelay) {
      const wait = this.crawlDelay - elapsed;
      log.debug(`Waiting ${wait}ms for crawl delay`);
      await new Promise(resolve => setTimeout(resolve, wait));
    }
  }

  /**
   * Fetch an SEP entry by slug
   */
  async fetchEntry(slug: string, options: { etag?: string; lastModified?: string } = {}): Promise<FetchResult> {
    const url = `${SEP_BASE_URL}/entries/${slug}/`;
    return this.fetch(url, options);
  }

  /**
   * Fetch a URL with retries and rate limiting
   */
  async fetch(url: string, options: { etag?: string; lastModified?: string } = {}): Promise<FetchResult> {
    await this.respectCrawlDelay();

    const headers: Record<string, string> = {};
    if (options.etag) {
      headers['If-None-Match'] = options.etag;
    }
    if (options.lastModified) {
      headers['If-Modified-Since'] = options.lastModified;
    }

    let lastError: Error | undefined;
    let backoff = 1000;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        log.debug(`Fetching ${url} (attempt ${attempt})`);
        
        const response = await this.httpClient.get(url, {
          headers,
          timeout: this.timeout,
        });

        this.lastFetchTime = Date.now();

        // Not modified - use cache
        if (response.status === 304) {
          log.debug(`${url} not modified (304)`);
          return {
            html: '',
            url,
            etag: response.etag,
            lastModified: response.lastModified,
            fromCache: true,
          };
        }

        if (response.status !== 200) {
          throw new NetworkError(`HTTP ${response.status}: ${response.statusText}`, url, response.status);
        }

        return {
          html: response.body,
          url,
          etag: response.etag,
          lastModified: response.lastModified,
          fromCache: false,
        };
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        log.warn(`Fetch attempt ${attempt} failed: ${lastError.message}`);
        
        if (attempt < this.maxRetries) {
          await new Promise(resolve => setTimeout(resolve, backoff));
          backoff *= 2; // Exponential backoff
        }
      }
    }

    throw new NetworkError(
      `Failed to fetch after ${this.maxRetries} attempts: ${lastError?.message}`,
      url
    );
  }

  /**
   * Build SEP entry URL from slug
   */
  static buildEntryUrl(slug: string): string {
    return `${SEP_BASE_URL}/entries/${slug}/`;
  }

  /**
   * Extract slug from SEP URL
   */
  static extractSlug(url: string): string | undefined {
    const match = url.match(/plato\.stanford\.edu\/entries\/([^\/]+)/);
    return match?.[1];
  }
}
