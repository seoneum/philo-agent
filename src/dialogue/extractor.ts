import type { ExtractedStructure, DialogueTurn } from './types.js';
import { logger } from '../utils/logger.js';

const log = logger.child('extractor');

/**
 * Extract philosophical structure from dialogue text
 * 
 * This is a simplified rule-based extractor. In production,
 * this would use an LLM or more sophisticated NLP.
 */
export function extractStructure(turn: DialogueTurn, existing: ExtractedStructure): ExtractedStructure {
  const text = turn.content;
  
  // Clone existing structure
  const result: ExtractedStructure = {
    concepts: [...existing.concepts],
    claims: [...existing.claims],
    questions: [...existing.questions],
    arguments: existing.arguments ? [...existing.arguments] : undefined,
  };

  // Extract questions (sentences ending with ?)
  const questions = text.match(/[^.!?]*\?/g) || [];
  for (const q of questions) {
    const cleaned = q.trim();
    if (cleaned.length > 10 && !result.questions.includes(cleaned)) {
      result.questions.push(cleaned);
    }
  }

  // Extract potential claims (declarative sentences with philosophical markers)
  const claimMarkers = [
    /I (?:believe|think|argue|claim|assert) that ([^.!?]+)/gi,
    /(?:Therefore|Thus|Hence|So),? ([^.!?]+)/gi,
    /It (?:is|seems|appears) (?:true|false|clear) that ([^.!?]+)/gi,
  ];

  for (const pattern of claimMarkers) {
    let match: RegExpExecArray | null = pattern.exec(text);
    while (match) {
      const claim = match[1].trim();
      if (claim.length > 10) {
        // Determine modality based on context
        let modality: 'asserted' | 'considered' | 'uncertain' = 'asserted';
        if (/seems|appears|might|could|perhaps/i.test(match[0])) {
          modality = 'uncertain';
        } else if (/consider|if|suppose/i.test(match[0])) {
          modality = 'considered';
        }
        
        result.claims.push({ content: claim, modality });
      }
      match = pattern.exec(text);
    }
  }

  // Extract philosophical concepts (capitalized terms, defined terms)
  const conceptPatterns = [
    /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b(?:\s+is\s+|\s+means\s+)/g,
    /(?:the concept of|the idea of|what is)\s+([a-zA-Z]+)/gi,
  ];

  for (const pattern of conceptPatterns) {
    let match: RegExpExecArray | null = pattern.exec(text);
    while (match) {
      const concept = match[1].trim().toLowerCase();
      if (concept.length > 3 && !result.concepts.includes(concept)) {
        result.concepts.push(concept);
      }
      match = pattern.exec(text);
    }
  }

  log.debug(`Extracted: ${result.concepts.length} concepts, ${result.claims.length} claims, ${result.questions.length} questions`);
  
  return result;
}

/**
 * Merge new extractions into existing structure
 */
export function mergeStructures(base: ExtractedStructure, addition: ExtractedStructure): ExtractedStructure {
  return {
    concepts: [...new Set([...base.concepts, ...addition.concepts])],
    claims: [...base.claims, ...addition.claims],
    questions: [...new Set([...base.questions, ...addition.questions])],
    arguments: base.arguments || addition.arguments 
      ? [...(base.arguments || []), ...(addition.arguments || [])]
      : undefined,
  };
}

/**
 * Summarize extracted structure for display
 */
export function summarizeStructure(structure: ExtractedStructure): string {
  const parts: string[] = [];
  
  if (structure.concepts.length > 0) {
    parts.push(`**Concepts**: ${structure.concepts.join(', ')}`);
  }
  
  if (structure.claims.length > 0) {
    parts.push(`**Claims** (${structure.claims.length}):`);
    for (const claim of structure.claims.slice(-5)) {
      parts.push(`  - [${claim.modality}] ${claim.content}`);
    }
  }
  
  if (structure.questions.length > 0) {
    parts.push(`**Open Questions**: ${structure.questions.slice(-3).join(' | ')}`);
  }
  
  return parts.join('\n');
}
