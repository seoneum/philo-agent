import type { IHttpClient, HttpOptions, HttpResponse, IRateLimiter } from '../ports/http-client.js';

export class RateLimiter implements IRateLimiter {
  private lastRequest: Map<string, number> = new Map();
  private delays: Map<string, number> = new Map();
  private defaultDelay = 1000;

  setDelay(host: string, delayMs: number): void {
    this.delays.set(host, delayMs);
  }

  async acquire(host: string): Promise<void> {
    const delay = this.delays.get(host) ?? this.defaultDelay;
    const lastTime = this.lastRequest.get(host) ?? 0;
    const now = Date.now();
    const elapsed = now - lastTime;

    if (elapsed < delay) {
      await new Promise(resolve => setTimeout(resolve, delay - elapsed));
    }

    this.lastRequest.set(host, Date.now());
  }
}

export class FetchHttpClient implements IHttpClient {
  constructor(private rateLimiter?: IRateLimiter) {}

  private getHost(url: string): string {
    return new URL(url).host;
  }

  async get(url: string, options: HttpOptions = {}): Promise<HttpResponse> {
    if (this.rateLimiter) {
      await this.rateLimiter.acquire(this.getHost(url));
    }

    const controller = new AbortController();
    const timeout = options.timeout ?? 30000;
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: options.headers,
        signal: controller.signal,
      });

      const body = await response.text();
      const headers: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });

      return {
        status: response.status,
        statusText: response.statusText,
        headers,
        body,
        etag: headers['etag'],
        lastModified: headers['last-modified'],
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async post(url: string, body: unknown, options: HttpOptions = {}): Promise<HttpResponse> {
    if (this.rateLimiter) {
      await this.rateLimiter.acquire(this.getHost(url));
    }

    const controller = new AbortController();
    const timeout = options.timeout ?? 30000;
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...options.headers,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const responseBody = await response.text();
      const headers: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });

      return {
        status: response.status,
        statusText: response.statusText,
        headers,
        body: responseBody,
        etag: headers['etag'],
        lastModified: headers['last-modified'],
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
