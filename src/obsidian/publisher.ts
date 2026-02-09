import type { IFileSystem } from '../ports/filesystem.js';
import type { Concept, Claim } from '../memory/graph.js';
import { generateFrontmatter, formatWikilink, formatCitation, type SessionMetadata, type ConceptMetadata } from './templates.js';
import type { DialogueState } from '../dialogue/types.js';
import { join } from 'node:path';

export interface PublishSessionInput {
  state: DialogueState;
  vaultPath: string;
}

export interface PublishConceptInput {
  concept: Concept;
  linkedClaims: Claim[];
  vaultPath: string;
  relatedConcepts?: string[];
  sources?: Array<{ source: string; section?: string }>;
}

export class ObsidianPublisher {
  constructor(private fs: IFileSystem) {}

  async publishSessionNote(input: PublishSessionInput): Promise<string> {
    const { state, vaultPath } = input;
    
    const sanitizedTopic = this.sanitizeFilename(state.topic);
    const filename = `${sanitizedTopic}_${state.sessionId.slice(0, 8)}.md`;
    const sessionDir = join(vaultPath, 'sessions');
    await this.fs.mkdir(sessionDir);
    
    const filepath = join(sessionDir, filename);
    
    const metadata: SessionMetadata = {
      sessionId: state.sessionId,
      topic: state.topic,
      mode: state.mode,
      date: new Date().toISOString().split('T')[0],
      turnCount: state.turnCount,
      tags: ['dialogue', `mode/${state.mode}`, `phase/${state.phase}`],
    };
    
    const frontmatter = generateFrontmatter('session', metadata);
    
    const lines: string[] = [frontmatter];
    lines.push(`# ${state.topic}`);
    lines.push('');
    lines.push(`**Mode:** ${state.mode} | **Phase:** ${state.phase} | **Turns:** ${state.turnCount}`);
    lines.push('');
    
    if (state.extractedStructure.concepts.length > 0) {
      lines.push('## Key Concepts');
      lines.push('');
      state.extractedStructure.concepts.forEach(concept => {
        lines.push(`- ${formatWikilink(concept)}`);
      });
      lines.push('');
    }
    
    if (state.extractedStructure.questions.length > 0) {
      lines.push('## Questions Explored');
      lines.push('');
      state.extractedStructure.questions.forEach(question => {
        lines.push(`- ${question}`);
      });
      lines.push('');
    }
    
    lines.push('## Dialogue');
    lines.push('');
    
    state.history.forEach(turn => {
      const role = turn.role === 'user' ? '**User**' : '**Assistant**';
      const phase = turn.phase ? ` [${turn.phase}]` : '';
      lines.push(`### ${role}${phase}`);
      lines.push('');
      lines.push(turn.content);
      lines.push('');
    });
    
    if (state.extractedStructure.claims.length > 0) {
      lines.push('## Claims');
      lines.push('');
      state.extractedStructure.claims.forEach(claim => {
        const modalityTag = `[${claim.modality}]`;
        lines.push(`- ${modalityTag} ${claim.content}`);
      });
      lines.push('');
    }
    
    const content = lines.join('\n');
    await this.fs.writeFile(filepath, content);
    
    return filepath;
  }

  async publishConceptNote(input: PublishConceptInput): Promise<string> {
    const { concept, linkedClaims, vaultPath, relatedConcepts = [], sources = [] } = input;
    
    const sanitizedName = this.sanitizeFilename(concept.name);
    const filename = `${sanitizedName}.md`;
    const conceptsDir = join(vaultPath, 'concepts');
    await this.fs.mkdir(conceptsDir);
    
    const filepath = join(conceptsDir, filename);
    
    const metadata: ConceptMetadata = {
      conceptId: concept.conceptId,
      name: concept.name,
      sessionId: concept.sessionId,
      date: concept.createdAt.split('T')[0],
      tags: ['concept', 'philosophy'],
      relatedConcepts,
    };
    
    const frontmatter = generateFrontmatter('concept', metadata);
    
    const lines: string[] = [frontmatter];
    lines.push(`# ${concept.name}`);
    lines.push('');
    
    if (concept.definition) {
      lines.push('## Definition');
      lines.push('');
      lines.push(concept.definition);
      lines.push('');
    }
    
    if (relatedConcepts.length > 0) {
      lines.push('## Related Concepts');
      lines.push('');
      relatedConcepts.forEach(related => {
        lines.push(`- ${formatWikilink(related)}`);
      });
      lines.push('');
    }
    
    if (linkedClaims.length > 0) {
      lines.push('## Linked Claims');
      lines.push('');
      linkedClaims.forEach(claim => {
        const modalityTag = `[${claim.modality}]`;
        lines.push(`- ${modalityTag} ${claim.content}`);
      });
      lines.push('');
    }
    
    if (sources.length > 0) {
      lines.push('## Sources');
      lines.push('');
      sources.forEach(src => {
        lines.push(formatCitation(src.source, src.section));
        lines.push('');
      });
    }
    
    const content = lines.join('\n');
    await this.fs.writeFile(filepath, content);
    
    return filepath;
  }

  private sanitizeFilename(name: string): string {
    return name
      .replace(/[<>:"/\\|?*]/g, '')
      .replace(/\s+/g, '_')
      .toLowerCase();
  }
}
