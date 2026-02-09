export type {
  SocraticPhase,
  DialogueMode,
  ExtractedStructure,
  DialogueState,
  DialogueTurn,
  DialogueResponse,
  Citation,
  DialoguePolicy,
} from './types.js';

export { SocraticPolicy, createSocraticState, getPhaseDescription } from './socratic.js';
export { HegelianPolicy, createHegelianState } from './hegelian.js';
export type { HegelianPhase } from './hegelian.js';

export { extractStructure, mergeStructures, summarizeStructure } from './extractor.js';

import type { DialogueMode, DialogueState, DialoguePolicy } from './types.js';
import { SocraticPolicy, createSocraticState } from './socratic.js';
import { HegelianPolicy, createHegelianState } from './hegelian.js';

/**
 * Get dialogue policy for the specified mode
 */
export function getPolicy(mode: DialogueMode): DialoguePolicy {
  switch (mode) {
    case 'socratic':
      return new SocraticPolicy();
    case 'hegelian':
      return new HegelianPolicy();
    default:
      throw new Error(`Unknown dialogue mode: ${mode}`);
  }
}

/**
 * Create initial dialogue state for the specified mode
 */
export function createDialogueState(mode: DialogueMode, topic: string, sessionId: string): DialogueState {
  switch (mode) {
    case 'socratic':
      return createSocraticState(topic, sessionId);
    case 'hegelian':
      return createHegelianState(topic, sessionId);
    default:
      throw new Error(`Unknown dialogue mode: ${mode}`);
  }
}

/**
 * Advance dialogue state with new turn
 */
export function advanceDialogue(
  state: DialogueState,
  userInput: string,
  assistantResponse: string
): DialogueState {
  const policy = getPolicy(state.mode);
  const nextPhase = policy.nextPhase(state, userInput);
  
  return {
    ...state,
    phase: nextPhase,
    turnCount: state.turnCount + 2,
    history: [
      ...state.history,
      { role: 'user', content: userInput, timestamp: new Date().toISOString() },
      { role: 'assistant', content: assistantResponse, timestamp: new Date().toISOString(), phase: nextPhase },
    ],
  };
}
