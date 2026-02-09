/**
 * Dialogue phase in Socratic method
 */
export type SocraticPhase = 'elenchus' | 'maieutics' | 'aporia' | 'synthesis';

/**
 * Dialogue mode selection
 */
export type DialogueMode = 'socratic' | 'hegelian';

/**
 * Extracted structure from dialogue
 */
export interface ExtractedStructure {
  concepts: string[];
  claims: Array<{ content: string; modality: 'asserted' | 'considered' | 'uncertain' }>;
  questions: string[];
  arguments?: Array<{ conclusion: string; premises: string[] }>;
}

/**
 * Dialogue state maintained across turns
 */
export interface DialogueState {
  mode: DialogueMode;
  phase: SocraticPhase;
  topic: string;
  turnCount: number;
  history: DialogueTurn[];
  extractedStructure: ExtractedStructure;
  sessionId: string;
}

/**
 * Single dialogue turn
 */
export interface DialogueTurn {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  phase?: SocraticPhase;
  annotations?: Record<string, unknown>;
}

/**
 * Dialogue response from the engine
 */
export interface DialogueResponse {
  content: string;
  phase: SocraticPhase;
  suggestedFollowups?: string[];
  citations?: Citation[];
  extractedStructure?: ExtractedStructure;
}

/**
 * Citation from RAG source
 */
export interface Citation {
  source: string;
  section: string;
  quote: string;
  url?: string;
}

/**
 * Dialogue policy interface
 */
export interface DialoguePolicy {
  /** Get the current phase */
  getPhase(state: DialogueState): SocraticPhase;
  
  /** Determine next phase based on dialogue state */
  nextPhase(state: DialogueState, userInput: string): SocraticPhase;
  
  /** Generate response for current phase */
  generatePrompt(state: DialogueState, userInput: string): string;
  
  /** Check if dialogue should conclude */
  shouldConclude(state: DialogueState): boolean;
}
