import { join } from 'path';
import type { IFileSystem } from '../ports/filesystem.js';
import { sha256 } from '../utils/hash.js';
import { logger } from '../utils/logger.js';

const log = logger.child('sep-cache');

export interface CacheEntry {
  url: string;
  html: string;
  etag?: string;
  lastModified?: string;
  cachedAt: string;
}

export interface CacheOptions {
  cacheDir?: string;
  maxAge?: number;
}

const DEFAULT_CACHE_DIR = 'data/cache/sep';
const DEFAULT_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export class SEPCache {
  private cacheDir: string;
  private maxAge: number;

  constructor(
    private fs: IFileSystem,
    options: CacheOptions = {}
  ) {
    this.cacheDir = options.cacheDir ?? DEFAULT_CACHE_DIR;
    this.maxAge = options.maxAge ?? DEFAULT_MAX_AGE;
  }

  private getCachePath(url: string): string {
    const key = sha256(url).slice(0, 16);
    return join(this.cacheDir, `${key}.json`);
  }

  async get(url: string): Promise<CacheEntry | undefined> {
    const path = this.getCachePath(url);
    
    try {
      if (!await this.fs.exists(path)) {
        return undefined;
      }

      const content = await this.fs.readFile(path);
      const entry = JSON.parse(content) as CacheEntry;
      
      const cachedAt = new Date(entry.cachedAt).getTime();
      if (Date.now() - cachedAt > this.maxAge) {
        log.debug(`Cache entry stale: ${url}`);
        return undefined;
      }

      log.debug(`Cache hit: ${url}`);
      return entry;
    } catch (error) {
      log.warn(`Cache read error: ${error}`);
      return undefined;
    }
  }

  async set(url: string, html: string, metadata: { etag?: string; lastModified?: string } = {}): Promise<void> {
    const path = this.getCachePath(url);
    
    try {
      await this.fs.mkdir(this.cacheDir);
      
      const entry: CacheEntry = {
        url,
        html,
        etag: metadata.etag,
        lastModified: metadata.lastModified,
        cachedAt: new Date().toISOString(),
      };
      
      await this.fs.writeFile(path, JSON.stringify(entry, null, 2));
      log.debug(`Cached: ${url}`);
    } catch (error) {
      log.warn(`Cache write error: ${error}`);
    }
  }

  async invalidate(url: string): Promise<void> {
    const path = this.getCachePath(url);
    try {
      await this.fs.remove(path);
    } catch {
      // Ignore if not exists
    }
  }

  async clear(): Promise<void> {
    try {
      const files = await this.fs.readdir(this.cacheDir);
      for (const file of files) {
        if (file.endsWith('.json')) {
          await this.fs.remove(join(this.cacheDir, file));
        }
      }
      log.info('Cache cleared');
    } catch {
      // Ignore if dir doesn't exist
    }
  }
}
