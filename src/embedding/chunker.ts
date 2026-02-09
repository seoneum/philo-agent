import { sha256 } from '../utils/hash.js';

export interface Chunk {
  id: string;
  sourcePath: string;
  chunkIndex: number;
  text: string;
  hash: string;
  metadata: ChunkMetadata;
}

export interface ChunkMetadata {
  heading?: string;
  section?: string;
  fileType: string;
  startLine?: number;
  endLine?: number;
}

export function chunkMarkdown(content: string, sourcePath: string): Chunk[] {
  const chunks: Chunk[] = [];
  const lines = content.split('\n');
  
  let currentHeading = '';
  let currentSection = '';
  let currentText: string[] = [];
  let startLine = 0;
  let chunkIndex = 0;

  const flushChunk = (endLine: number) => {
    if (currentText.length > 0) {
      const text = currentText.join('\n').trim();
      if (text.length > 50) {
        const hash = sha256(text);
        chunks.push({
          id: sha256(`${sourcePath}::${chunkIndex}`),
          sourcePath,
          chunkIndex,
          text,
          hash,
          metadata: {
            heading: currentHeading || undefined,
            section: currentSection || undefined,
            fileType: 'markdown',
            startLine,
            endLine,
          },
        });
        chunkIndex++;
      }
      currentText = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    const h2Match = line.match(/^## (.+)$/);
    const h3Match = line.match(/^### (.+)$/);
    
    if (h2Match) {
      flushChunk(i - 1);
      currentHeading = h2Match[1];
      currentSection = '';
      startLine = i;
      currentText.push(line);
    } else if (h3Match) {
      flushChunk(i - 1);
      currentSection = h3Match[1];
      startLine = i;
      currentText.push(line);
    } else {
      currentText.push(line);
    }
  }
  
  flushChunk(lines.length - 1);
  return chunks;
}

export function chunkTypeScript(content: string, sourcePath: string): Chunk[] {
  const chunks: Chunk[] = [];
  const lines = content.split('\n');
  
  let currentDecl: string[] = [];
  let currentName = '';
  let startLine = 0;
  let chunkIndex = 0;
  let braceCount = 0;
  let inDeclaration = false;

  const flushChunk = (endLine: number) => {
    if (currentDecl.length > 0) {
      const text = currentDecl.join('\n').trim();
      if (text.length > 30) {
        const hash = sha256(text);
        chunks.push({
          id: sha256(`${sourcePath}::${chunkIndex}`),
          sourcePath,
          chunkIndex,
          text,
          hash,
          metadata: {
            heading: currentName || undefined,
            fileType: 'typescript',
            startLine,
            endLine,
          },
        });
        chunkIndex++;
      }
      currentDecl = [];
      currentName = '';
    }
  };

  const declPatterns = [
    /^export\s+(async\s+)?function\s+(\w+)/,
    /^export\s+(const|let|var)\s+(\w+)/,
    /^export\s+(class|interface|type|enum)\s+(\w+)/,
    /^(async\s+)?function\s+(\w+)/,
    /^(class|interface|type|enum)\s+(\w+)/,
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    if (!inDeclaration) {
      for (const pattern of declPatterns) {
        const match = line.match(pattern);
        if (match) {
          flushChunk(i - 1);
          inDeclaration = true;
          currentName = match[2] || match[1] || '';
          startLine = i;
          break;
        }
      }
    }

    if (inDeclaration) {
      currentDecl.push(line);
      braceCount += (line.match(/{/g) || []).length;
      braceCount -= (line.match(/}/g) || []).length;
      
      if (braceCount <= 0 && currentDecl.length > 0) {
        if (line.trim().endsWith(';') || line.trim().endsWith('}')) {
          flushChunk(i);
          inDeclaration = false;
          braceCount = 0;
        }
      }
    }
  }
  
  flushChunk(lines.length - 1);
  return chunks;
}

export function chunkFile(content: string, sourcePath: string): Chunk[] {
  if (sourcePath.endsWith('.md')) {
    return chunkMarkdown(content, sourcePath);
  } else if (sourcePath.endsWith('.ts') || sourcePath.endsWith('.tsx')) {
    return chunkTypeScript(content, sourcePath);
  } else if (sourcePath.endsWith('.json')) {
    const hash = sha256(content);
    return [{
      id: sha256(`${sourcePath}::0`),
      sourcePath,
      chunkIndex: 0,
      text: content,
      hash,
      metadata: { fileType: 'json' },
    }];
  }
  
  const hash = sha256(content);
  return [{
    id: sha256(`${sourcePath}::0`),
    sourcePath,
    chunkIndex: 0,
    text: content,
    hash,
    metadata: { fileType: 'unknown' },
  }];
}
