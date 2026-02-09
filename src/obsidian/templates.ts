/**
 * Templates for Obsidian note generation
 */

export interface SessionMetadata {
  sessionId: string;
  topic: string;
  mode: string;
  date: string;
  turnCount: number;
  tags?: string[];
}

export interface ConceptMetadata {
  conceptId: string;
  name: string;
  sessionId: string;
  date: string;
  tags?: string[];
  relatedConcepts?: string[];
}

/**
 * Generate YAML frontmatter for Obsidian notes
 */
export function generateFrontmatter(
  type: 'session' | 'concept',
  metadata: SessionMetadata | ConceptMetadata
): string {
  const lines: string[] = ['---'];
  
  if (type === 'session') {
    const m = metadata as SessionMetadata;
    lines.push(`type: dialogue-session`);
    lines.push(`session-id: "${m.sessionId}"`);
    lines.push(`topic: "${m.topic}"`);
    lines.push(`mode: ${m.mode}`);
    lines.push(`date: ${m.date}`);
    lines.push(`turn-count: ${m.turnCount}`);
    if (m.tags && m.tags.length > 0) {
      lines.push(`tags:`);
      m.tags.forEach(tag => {
        lines.push(`  - ${tag}`);
      });
    }
  } else {
    const m = metadata as ConceptMetadata;
    lines.push(`type: philosophical-concept`);
    lines.push(`concept-id: "${m.conceptId}"`);
    lines.push(`name: "${m.name}"`);
    lines.push(`session-id: "${m.sessionId}"`);
    lines.push(`date: ${m.date}`);
    if (m.tags && m.tags.length > 0) {
      lines.push(`tags:`);
      m.tags.forEach(tag => {
        lines.push(`  - ${tag}`);
      });
    }
    if (m.relatedConcepts && m.relatedConcepts.length > 0) {
      lines.push(`related-concepts:`);
      m.relatedConcepts.forEach(concept => {
        lines.push(`  - "${concept}"`);
      });
    }
  }
  
  lines.push('---');
  lines.push('');
  return lines.join('\n');
}

/**
 * Format an Obsidian wikilink
 */
export function formatWikilink(target: string, display?: string): string {
  if (display && display !== target) {
    return `[[${target}|${display}]]`;
  }
  return `[[${target}]]`;
}

/**
 * Format a citation from SEP or other sources
 */
export function formatCitation(source: string, section?: string): string {
  if (section) {
    return `> [!cite] ${source} § ${section}`;
  }
  return `> [!cite] ${source}`;
}
