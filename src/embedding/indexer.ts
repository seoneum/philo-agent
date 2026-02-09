import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import { Embedder } from './embedder.js';
import { EmbeddingStore } from './store.js';
import { chunkFile, Chunk } from './chunker.js';
import { logger } from '../utils/logger.js';

const log = logger.child('indexer');

export interface IndexerOptions {
  watchDirs?: string[];
  includePatterns?: RegExp[];
  batchSize?: number;
}

const DEFAULT_WATCH_DIRS = [
  '.sisyphus/plans',
  '.sisyphus/drafts',
  'skill/references',
];

const DEFAULT_INCLUDE_PATTERNS = [
  /\.md$/,
  /\.ts$/,
  /\.json$/,
];

export class Indexer {
  private embedder: Embedder;
  private store: EmbeddingStore;
  private watchDirs: string[];
  private includePatterns: RegExp[];
  private batchSize: number;
  private projectRoot: string;

  constructor(
    embedder: Embedder,
    store: EmbeddingStore,
    projectRoot: string,
    options: IndexerOptions = {}
  ) {
    this.embedder = embedder;
    this.store = store;
    this.projectRoot = projectRoot;
    this.watchDirs = options.watchDirs || DEFAULT_WATCH_DIRS;
    this.includePatterns = options.includePatterns || DEFAULT_INCLUDE_PATTERNS;
    this.batchSize = options.batchSize || 100;
  }

  private getFilesToIndex(): string[] {
    const files: string[] = [];

    for (const dir of this.watchDirs) {
      const fullDir = join(this.projectRoot, dir);
      try {
        this.walkDir(fullDir, files);
      } catch (error) {
        log.warn(`Cannot read directory ${dir}`, { error: String(error) });
      }
    }

    return files.filter(f => 
      this.includePatterns.some(pattern => pattern.test(f))
    );
  }

  private walkDir(dir: string, files: string[]): void {
    const entries = readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        this.walkDir(fullPath, files);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }

  async indexAll(): Promise<{ indexed: number; skipped: number; errors: number }> {
    const files = this.getFilesToIndex();
    log.info(`Found ${files.length} files to index`);

    let indexed = 0;
    let skipped = 0;
    let errors = 0;

    for (const file of files) {
      try {
        const result = await this.indexFile(file);
        indexed += result.indexed;
        skipped += result.skipped;
      } catch (error) {
        log.error(`Failed to index ${file}`, { error: String(error) });
        errors++;
      }
    }

    log.info(`Indexing complete: ${indexed} indexed, ${skipped} skipped, ${errors} errors`);
    return { indexed, skipped, errors };
  }

  async indexFile(filePath: string): Promise<{ indexed: number; skipped: number }> {
    const relativePath = relative(this.projectRoot, filePath);
    log.debug(`Processing ${relativePath}`);

    const content = readFileSync(filePath, 'utf-8');
    const chunks = chunkFile(content, relativePath);

    const newChunks: Chunk[] = [];
    let skipped = 0;

    for (const chunk of chunks) {
      if (this.store.hasHash(relativePath, chunk.hash)) {
        skipped++;
      } else {
        newChunks.push(chunk);
      }
    }

    if (newChunks.length === 0) {
      log.debug(`All ${chunks.length} chunks unchanged for ${relativePath}`);
      return { indexed: 0, skipped };
    }

    log.debug(`Embedding ${newChunks.length} new chunks for ${relativePath}`);
    
    for (let i = 0; i < newChunks.length; i += this.batchSize) {
      const batch = newChunks.slice(i, i + this.batchSize);
      const texts = batch.map(c => c.text);
      const embeddings = await this.embedder.embed(texts);

      for (let j = 0; j < batch.length; j++) {
        const chunk = batch[j];
        const { embedding } = embeddings[j];
        
        this.store.upsert(
          chunk.id,
          chunk.sourcePath,
          chunk.chunkIndex,
          chunk.text,
          chunk.hash,
          embedding,
          chunk.metadata as unknown as Record<string, unknown>
        );
      }
    }

    return { indexed: newChunks.length, skipped };
  }

  cleanup(): number {
    const allEmbeddings = this.store.getAll();
    const existingPaths = new Set(this.getFilesToIndex().map(f => 
      relative(this.projectRoot, f)
    ));

    let removed = 0;
    const pathsToRemove = new Set<string>();

    for (const emb of allEmbeddings) {
      if (!existingPaths.has(emb.sourcePath)) {
        pathsToRemove.add(emb.sourcePath);
      }
    }

    for (const path of pathsToRemove) {
      removed += this.store.deleteBySource(path);
      log.info(`Removed embeddings for deleted file: ${path}`);
    }

    return removed;
  }
}
