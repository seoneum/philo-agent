import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { SEPFetcher } from '../src/rag/fetcher.js';
import { parseSEPArticle, type ParsedArticle } from '../src/rag/parser.js';
import { chunkSEPArticle, mergeSmallChunks, type SEPChunk } from '../src/rag/chunker.js';
import { SEPCache } from '../src/rag/cache.js';
import { RAGPipeline } from '../src/rag/index.js';
import { MockHttpClient } from '../src/adapters/mock/mock-http-client.js';
import { MockFileSystem } from '../src/adapters/mock/mock-filesystem.js';

const FIXTURE_PATH = join(__dirname, 'fixtures/sep/aristotle-ethics.html');
const FIXTURE_HTML = readFileSync(FIXTURE_PATH, 'utf-8');

describe('SEPFetcher', () => {
  let httpClient: MockHttpClient;
  let fetcher: SEPFetcher;

  beforeEach(() => {
    httpClient = new MockHttpClient();
    fetcher = new SEPFetcher(httpClient, { crawlDelay: 0 });
  });

  describe('buildEntryUrl', () => {
    it('constructs correct SEP entry URL', () => {
      const url = SEPFetcher.buildEntryUrl('aristotle-ethics');
      expect(url).toBe('https://plato.stanford.edu/entries/aristotle-ethics/');
    });
  });

  describe('extractSlug', () => {
    it('extracts slug from full URL', () => {
      const slug = SEPFetcher.extractSlug('https://plato.stanford.edu/entries/aristotle-ethics/');
      expect(slug).toBe('aristotle-ethics');
    });

    it('returns undefined for invalid URL', () => {
      const slug = SEPFetcher.extractSlug('https://example.com/page');
      expect(slug).toBeUndefined();
    });
  });

  describe('fetch', () => {
    it('returns HTML content on success', async () => {
      httpClient.onGet('aristotle-ethics', { 
        status: 200, 
        body: FIXTURE_HTML,
        etag: '"abc123"',
        lastModified: 'Wed, 01 Jan 2025 00:00:00 GMT'
      });

      const result = await fetcher.fetchEntry('aristotle-ethics');
      
      expect(result.html).toBe(FIXTURE_HTML);
      expect(result.fromCache).toBe(false);
      expect(result.etag).toBe('"abc123"');
    });

    it('returns fromCache true on 304 response', async () => {
      httpClient.onGet('aristotle-ethics', { status: 304 });

      const result = await fetcher.fetchEntry('aristotle-ethics', { etag: '"abc123"' });
      
      expect(result.fromCache).toBe(true);
      expect(result.html).toBe('');
    });

    it('throws NetworkError on HTTP error', async () => {
      httpClient.onGet('nonexistent', { status: 404, statusText: 'Not Found' });

      await expect(fetcher.fetchEntry('nonexistent')).rejects.toThrow('HTTP 404');
    });

    it('retries on failure with exponential backoff', async () => {
      let attempts = 0;
      httpClient.addRoute({
        method: 'GET',
        urlPattern: 'retry-test',
        response: () => {
          attempts++;
          if (attempts < 3) {
            throw new Error('Network error');
          }
          return { status: 200, statusText: 'OK', headers: {}, body: 'success' };
        }
      });

      const result = await fetcher.fetch('https://plato.stanford.edu/entries/retry-test/');
      expect(result.html).toBe('success');
      expect(attempts).toBe(3);
    });
  });
});

describe('parseSEPArticle', () => {
  let article: ParsedArticle;

  beforeEach(() => {
    article = parseSEPArticle(FIXTURE_HTML);
  });

  it('extracts article title', () => {
    expect(article.title).toBe("Aristotle's Ethics");
  });

  it('extracts author', () => {
    expect(article.author).toBe('Richard Kraut');
  });

  it('parses sections with correct hierarchy', () => {
    expect(article.sections.length).toBeGreaterThan(0);
    
    const happinessSection = article.sections.find(s => s.heading.includes('Happiness'));
    expect(happinessSection).toBeDefined();
    expect(happinessSection?.subsections.length).toBeGreaterThan(0);
  });

  it('preserves section anchors', () => {
    const sectionWithAnchor = article.sections.find(s => s.anchor);
    expect(sectionWithAnchor?.anchor).toBeDefined();
  });

  it('extracts bibliography entries', () => {
    expect(article.bibliography).toBeDefined();
    expect(article.bibliography!.length).toBeGreaterThan(0);
    expect(article.bibliography![0]).toContain('Aristotle');
  });

  it('strips HTML tags from content', () => {
    for (const section of article.sections) {
      expect(section.content).not.toMatch(/<[^>]+>/);
    }
  });
});

describe('chunkSEPArticle', () => {
  let article: ParsedArticle;
  let chunks: SEPChunk[];
  const sourceUrl = 'https://plato.stanford.edu/entries/aristotle-ethics/';

  beforeEach(() => {
    article = parseSEPArticle(FIXTURE_HTML);
    chunks = chunkSEPArticle(article, sourceUrl);
  });

  it('creates chunks from article', () => {
    expect(chunks.length).toBeGreaterThan(0);
  });

  it('assigns unique chunk IDs', () => {
    const ids = chunks.map(c => c.chunkId);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('includes source URL in all chunks', () => {
    for (const chunk of chunks) {
      expect(chunk.sourceUrl).toBe(sourceUrl);
    }
  });

  it('includes heading path for citation', () => {
    for (const chunk of chunks) {
      expect(chunk.headingPath).toBeTruthy();
    }
  });

  it('estimates token count', () => {
    for (const chunk of chunks) {
      expect(chunk.tokenEstimate).toBeGreaterThan(0);
    }
  });

  it('respects minimum token threshold', () => {
    const minChunks = chunkSEPArticle(article, sourceUrl, { minTokens: 200 });
    for (const chunk of minChunks) {
      expect(chunk.tokenEstimate).toBeGreaterThanOrEqual(200);
    }
  });

  it('generates deterministic chunk IDs', () => {
    const chunks1 = chunkSEPArticle(article, sourceUrl);
    const chunks2 = chunkSEPArticle(article, sourceUrl);
    expect(chunks1[0].chunkId).toBe(chunks2[0].chunkId);
  });
});

describe('mergeSmallChunks', () => {
  it('merges consecutive small chunks with same heading', () => {
    const chunks: SEPChunk[] = [
      { chunkId: '1', sourceUrl: 'url', headingPath: 'Section A', content: 'short', chunkIndex: 0, tokenEstimate: 50 },
      { chunkId: '2', sourceUrl: 'url', headingPath: 'Section A', content: 'also short', chunkIndex: 1, tokenEstimate: 50 },
      { chunkId: '3', sourceUrl: 'url', headingPath: 'Section B', content: 'different', chunkIndex: 2, tokenEstimate: 50 },
    ];

    const merged = mergeSmallChunks(chunks, 100);
    
    expect(merged.length).toBe(2);
    expect(merged[0].content).toContain('short');
    expect(merged[0].content).toContain('also short');
  });

  it('preserves chunks above threshold', () => {
    const chunks: SEPChunk[] = [
      { chunkId: '1', sourceUrl: 'url', headingPath: 'Section A', content: 'large chunk', chunkIndex: 0, tokenEstimate: 200 },
      { chunkId: '2', sourceUrl: 'url', headingPath: 'Section A', content: 'another large', chunkIndex: 1, tokenEstimate: 200 },
    ];

    const merged = mergeSmallChunks(chunks, 100);
    expect(merged.length).toBe(2);
  });
});

describe('SEPCache', () => {
  let fs: MockFileSystem;
  let cache: SEPCache;

  beforeEach(() => {
    fs = new MockFileSystem();
    cache = new SEPCache(fs, { cacheDir: 'cache', maxAge: 1000 * 60 * 60 });
  });

  it('returns undefined for non-existent entry', async () => {
    const entry = await cache.get('https://example.com/missing');
    expect(entry).toBeUndefined();
  });

  it('stores and retrieves cache entry', async () => {
    const url = 'https://plato.stanford.edu/entries/test/';
    await cache.set(url, '<html>content</html>', { etag: '"123"' });
    
    const entry = await cache.get(url);
    expect(entry).toBeDefined();
    expect(entry!.html).toBe('<html>content</html>');
    expect(entry!.etag).toBe('"123"');
  });

  it('invalidates cache entry', async () => {
    const url = 'https://plato.stanford.edu/entries/test/';
    await cache.set(url, '<html>content</html>');
    await cache.invalidate(url);
    
    const entry = await cache.get(url);
    expect(entry).toBeUndefined();
  });

  it('clears all cache entries', async () => {
    await cache.set('https://example.com/a', 'content a');
    await cache.set('https://example.com/b', 'content b');
    await cache.clear();
    
    expect(await cache.get('https://example.com/a')).toBeUndefined();
    expect(await cache.get('https://example.com/b')).toBeUndefined();
  });
});

describe('RAGPipeline', () => {
  let httpClient: MockHttpClient;
  let fs: MockFileSystem;
  let pipeline: RAGPipeline;

  beforeEach(() => {
    httpClient = new MockHttpClient();
    fs = new MockFileSystem();
    pipeline = new RAGPipeline({ httpClient, filesystem: fs });

    httpClient.onGet('aristotle-ethics', {
      status: 200,
      body: FIXTURE_HTML,
      etag: '"test-etag"'
    });
  });

  it('processes SEP entry end-to-end', async () => {
    const result = await pipeline.processEntry('aristotle-ethics');
    
    expect(result.article.title).toBe("Aristotle's Ethics");
    expect(result.chunks.length).toBeGreaterThan(0);
  });

  it('caches fetched content', async () => {
    await pipeline.processEntry('aristotle-ethics');
    
    const files = fs.getAllFiles();
    expect(files.size).toBeGreaterThan(0);
  });

  it('uses cache on subsequent requests', async () => {
    await pipeline.processEntry('aristotle-ethics');
    
    httpClient.reset();
    
    const result = await pipeline.processEntry('aristotle-ethics');
    expect(result.article.title).toBe("Aristotle's Ethics");
    expect(httpClient.getRequests().length).toBe(0);
  });
});
