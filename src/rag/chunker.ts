import { sha256 } from '../utils/hash.js';
import type { ParsedArticle } from './parser.js';
import { logger } from '../utils/logger.js';

const log = logger.child('sep-chunker');

export interface SEPChunk {
  chunkId: string;
  sourceUrl: string;
  headingPath: string;
  anchor?: string;
  content: string;
  chunkIndex: number;
  tokenEstimate: number;
}

export interface ChunkerOptions {
  targetTokens?: number;
  minTokens?: number;
  maxTokens?: number;
}

const DEFAULT_TARGET_TOKENS = 500;
const DEFAULT_MIN_TOKENS = 100;
const DEFAULT_MAX_TOKENS = 1000;
const CHARS_PER_TOKEN = 4;

export function chunkSEPArticle(article: ParsedArticle, sourceUrl: string, options: ChunkerOptions = {}): SEPChunk[] {
  const targetTokens = options.targetTokens ?? DEFAULT_TARGET_TOKENS;
  const minTokens = options.minTokens ?? DEFAULT_MIN_TOKENS;
  const maxTokens = options.maxTokens ?? DEFAULT_MAX_TOKENS;
  
  const chunks: SEPChunk[] = [];
  let chunkIndex = 0;

  function estimateTokens(text: string): number {
    return Math.ceil(text.length / CHARS_PER_TOKEN);
  }

  function addChunkDirect(content: string, headingPath: string, anchor?: string): void {
    const chunkId = sha256(`${sourceUrl}::${chunkIndex}`).slice(0, 16);
    chunks.push({
      chunkId,
      sourceUrl,
      headingPath,
      anchor,
      content,
      chunkIndex,
      tokenEstimate: estimateTokens(content),
    });
    chunkIndex++;
  }

  function addChunk(content: string, headingPath: string, anchor?: string): void {
    const tokens = estimateTokens(content);
    if (tokens < minTokens) {
      log.debug(`Skipping small chunk (${tokens} tokens): ${headingPath}`);
      return;
    }

    if (tokens > maxTokens) {
      const paragraphs = content.split(/\n\n+/);
      let currentChunk = '';
      
      for (const para of paragraphs) {
        if (estimateTokens(currentChunk + para) > targetTokens && currentChunk) {
          addChunkDirect(currentChunk.trim(), headingPath, anchor);
          currentChunk = para;
        } else {
          currentChunk += (currentChunk ? '\n\n' : '') + para;
        }
      }
      
      if (currentChunk.trim()) {
        addChunkDirect(currentChunk.trim(), headingPath, anchor);
      }
    } else {
      addChunkDirect(content, headingPath, anchor);
    }
  }

  for (const section of article.sections) {
    const headingPath = section.heading;
    
    if (section.content) {
      addChunk(section.content, headingPath, section.anchor);
    }

    for (const subsection of section.subsections) {
      const subPath = `${headingPath} > ${subsection.heading}`;
      if (subsection.content) {
        addChunk(subsection.content, subPath, subsection.anchor);
      }
    }
  }

  log.info(`Created ${chunks.length} chunks from "${article.title}"`);
  return chunks;
}

export function mergeSmallChunks(chunks: SEPChunk[], minTokens: number = 150): SEPChunk[] {
  if (chunks.length < 2) return chunks;

  const merged: SEPChunk[] = [];
  let current = chunks[0];

  for (let i = 1; i < chunks.length; i++) {
    const next = chunks[i];
    
    if (current.tokenEstimate < minTokens && current.headingPath === next.headingPath) {
      current = {
        ...current,
        content: `${current.content}\n\n${next.content}`,
        tokenEstimate: current.tokenEstimate + next.tokenEstimate,
      };
    } else {
      merged.push(current);
      current = next;
    }
  }
  
  merged.push(current);
  return merged;
}
