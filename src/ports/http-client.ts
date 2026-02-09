/**
 * HTTP client port interface - abstracts network requests
 */
export interface IHttpClient {
  /** Perform GET request */
  get(url: string, options?: HttpOptions): Promise<HttpResponse>;

  /** Perform POST request */
  post(url: string, body: unknown, options?: HttpOptions): Promise<HttpResponse>;
}

export interface HttpOptions {
  headers?: Record<string, string>;
  timeout?: number;
  /** Rate limit: minimum ms between requests to same host */
  rateLimit?: number;
}

export interface HttpResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  /** ETag header if present */
  etag?: string;
  /** Last-Modified header if present */
  lastModified?: string;
}

/**
 * Rate limiter interface for HTTP requests
 */
export interface IRateLimiter {
  /** Wait until request is allowed, then record the request */
  acquire(host: string): Promise<void>;

  /** Set delay for a specific host (in ms) */
  setDelay(host: string, delayMs: number): void;
}
