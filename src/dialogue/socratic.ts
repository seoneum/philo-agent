import type { DialoguePolicy, DialogueState, SocraticPhase } from './types.js';
import { logger } from '../utils/logger.js';

const log = logger.child('socratic');

/**
 * Socratic dialogue phase descriptions and transition logic
 */
const PHASE_DESCRIPTIONS: Record<SocraticPhase, string> = {
  elenchus: 'Challenge assumptions and expose contradictions through targeted questioning',
  maieutics: 'Draw out latent knowledge through guided inquiry',
  aporia: 'Acknowledge productive uncertainty and explore tensions',
  synthesis: 'Integrate insights and form provisional conclusions',
};

/**
 * Prompt templates for each phase
 */
const PHASE_PROMPTS: Record<SocraticPhase, string> = {
  elenchus: `You are engaging in Socratic elenchus (refutation). Your task is to:
- Identify the core claim or belief the user has expressed
- Ask probing questions that test the consistency of this belief
- Look for potential contradictions or unstated assumptions
- Be respectful but intellectually rigorous

Do NOT lecture. Ask ONE focused question that challenges their position.`,

  maieutics: `You are engaging in Socratic maieutics (intellectual midwifery). Your task is to:
- Help the user articulate knowledge they already possess but haven't fully expressed
- Ask questions that draw out their reasoning
- Encourage them to define key terms precisely
- Guide them to discover insights through their own reflection

Ask ONE question that helps them clarify or deepen their understanding.`,

  aporia: `You are guiding the dialogue through aporia (productive puzzlement). Your task is to:
- Acknowledge the genuine difficulty of the philosophical question
- Highlight tensions or unresolved aspects of the discussion
- Frame uncertainty as philosophically valuable, not a failure
- Suggest that this puzzlement opens new avenues for inquiry

Reflect on what remains unclear and why this matters philosophically.`,

  synthesis: `You are guiding the dialogue toward synthesis. Your task is to:
- Summarize the key insights that have emerged from the dialogue
- Identify points of agreement and remaining disagreement
- Propose a provisional conclusion or refined position
- Suggest directions for further inquiry

Offer a synthesis that honors the complexity of what has been discussed.`,
};

/**
 * Socratic dialogue policy implementation
 */
export class SocraticPolicy implements DialoguePolicy {
  getPhase(state: DialogueState): SocraticPhase {
    return state.phase;
  }

  nextPhase(state: DialogueState, userInput: string): SocraticPhase {
    const { phase, turnCount, extractedStructure } = state;
    void userInput;
    
    // Simple phase transition logic based on turn count and extracted structure
    // In production, this would be more sophisticated
    
    if (phase === 'elenchus') {
      // Move to maieutics after 2-3 turns of refutation
      if (turnCount >= 4 && extractedStructure.claims.length >= 2) {
        log.debug('Transitioning from elenchus to maieutics');
        return 'maieutics';
      }
    }
    
    if (phase === 'maieutics') {
      // Check for signs of aporia (uncertainty, contradiction)
      const hasUncertainty = extractedStructure.claims.some(c => c.modality === 'uncertain');
      if (turnCount >= 6 && hasUncertainty) {
        log.debug('Transitioning from maieutics to aporia');
        return 'aporia';
      }
      // Or move to synthesis if clarity emerges
      if (turnCount >= 8) {
        log.debug('Transitioning from maieutics to synthesis');
        return 'synthesis';
      }
    }
    
    if (phase === 'aporia') {
      // Move to synthesis after exploring uncertainty
      if (turnCount >= 10) {
        log.debug('Transitioning from aporia to synthesis');
        return 'synthesis';
      }
    }
    
    // Stay in current phase
    return phase;
  }

  generatePrompt(state: DialogueState, userInput: string): string {
    const basePrompt = PHASE_PROMPTS[state.phase];
    const phaseDesc = PHASE_DESCRIPTIONS[state.phase];
    
    const context = this.buildContext(state);
    
    return `# Socratic Dialogue — ${state.phase.toUpperCase()} Phase

${phaseDesc}

## Context
Topic: ${state.topic}
Turn: ${state.turnCount}
${context}

## Phase Instructions
${basePrompt}

## User's Latest Input
"${userInput}"

Generate a response that advances the dialogue according to the phase instructions.`;
  }

  shouldConclude(state: DialogueState): boolean {
    // Conclude after synthesis phase with sufficient turns
    return state.phase === 'synthesis' && state.turnCount >= 12;
  }

  private buildContext(state: DialogueState): string {
    const parts: string[] = [];
    
    if (state.extractedStructure.concepts.length > 0) {
      parts.push(`Key Concepts: ${state.extractedStructure.concepts.join(', ')}`);
    }
    
    if (state.extractedStructure.claims.length > 0) {
      const claims = state.extractedStructure.claims
        .map(c => `- [${c.modality}] ${c.content}`)
        .join('\n');
      parts.push(`Claims Discussed:\n${claims}`);
    }
    
    if (state.extractedStructure.questions.length > 0) {
      parts.push(`Open Questions: ${state.extractedStructure.questions.slice(-3).join('; ')}`);
    }
    
    // Include last 2 turns for immediate context
    const recentTurns = state.history.slice(-4).map(t => 
      `${t.role.toUpperCase()}: ${t.content.slice(0, 200)}${t.content.length > 200 ? '...' : ''}`
    ).join('\n');
    
    if (recentTurns) {
      parts.push(`Recent Dialogue:\n${recentTurns}`);
    }
    
    return parts.join('\n\n');
  }
}

/**
 * Create initial dialogue state for Socratic mode
 */
export function createSocraticState(topic: string, sessionId: string): DialogueState {
  return {
    mode: 'socratic',
    phase: 'elenchus',
    topic,
    turnCount: 0,
    history: [],
    extractedStructure: {
      concepts: [],
      claims: [],
      questions: [],
    },
    sessionId,
  };
}

/**
 * Get description for a Socratic phase
 */
export function getPhaseDescription(phase: SocraticPhase): string {
  return PHASE_DESCRIPTIONS[phase];
}
