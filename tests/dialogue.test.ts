import { describe, it, expect } from 'vitest';
import {
  SocraticPolicy,
  createSocraticState,
  getPhaseDescription,
  getPolicy,
  createDialogueState,
  advanceDialogue,
  extractStructure,
  mergeStructures,
  summarizeStructure,
} from '../src/dialogue/index.js';
import type { DialogueState, ExtractedStructure, DialogueTurn } from '../src/dialogue/types.js';
import { NotImplementedError } from '../src/utils/errors.js';
import { HegelianPolicy } from '../src/dialogue/hegelian.js';

describe('Dialogue: Socratic policy', () => {
  it('returns phase description', () => {
    expect(getPhaseDescription('aporia')).toContain('productive uncertainty');
  });

  it('transitions from elenchus to maieutics after enough turns and claims', () => {
    const policy = new SocraticPolicy();
    const base = createSocraticState('virtue', 'session-1');
    const state: DialogueState = {
      ...base,
      turnCount: 4,
      extractedStructure: {
        ...base.extractedStructure,
        claims: [
          { content: 'virtue is knowledge', modality: 'asserted' },
          { content: 'knowledge is teachable', modality: 'asserted' },
        ],
      },
    };

    expect(policy.nextPhase(state, 'What is virtue?')).toBe('maieutics');
  });

  it('stays in elenchus when criteria are not met', () => {
    const policy = new SocraticPolicy();
    const base = createSocraticState('virtue', 'session-1');
    const state: DialogueState = {
      ...base,
      turnCount: 2,
      extractedStructure: {
        ...base.extractedStructure,
        claims: [{ content: 'virtue is knowledge', modality: 'asserted' }],
      },
    };

    expect(policy.nextPhase(state, 'I think virtue matters.')).toBe('elenchus');
  });

  it('transitions from maieutics to aporia when uncertainty appears', () => {
    const policy = new SocraticPolicy();
    const base = createSocraticState('justice', 'session-2');
    const state: DialogueState = {
      ...base,
      phase: 'maieutics',
      turnCount: 6,
      extractedStructure: {
        ...base.extractedStructure,
        claims: [{ content: 'justice might be relative', modality: 'uncertain' }],
      },
    };

    expect(policy.nextPhase(state, 'I am unsure now.')).toBe('aporia');
  });

  it('transitions from maieutics to synthesis with clarity', () => {
    const policy = new SocraticPolicy();
    const base = createSocraticState('justice', 'session-3');
    const state: DialogueState = {
      ...base,
      phase: 'maieutics',
      turnCount: 8,
      extractedStructure: {
        ...base.extractedStructure,
        claims: [{ content: 'justice is fairness', modality: 'asserted' }],
      },
    };

    expect(policy.nextPhase(state, 'So justice is fairness.')).toBe('synthesis');
  });

  it('transitions from aporia to synthesis after reflection', () => {
    const policy = new SocraticPolicy();
    const base = createSocraticState('knowledge', 'session-4');
    const state: DialogueState = {
      ...base,
      phase: 'aporia',
      turnCount: 10,
    };

    expect(policy.nextPhase(state, 'Let us conclude.')).toBe('synthesis');
  });

  it('concludes after synthesis with sufficient turns', () => {
    const policy = new SocraticPolicy();
    const base = createSocraticState('being', 'session-5');
    const state: DialogueState = {
      ...base,
      phase: 'synthesis',
      turnCount: 12,
    };

    expect(policy.shouldConclude(state)).toBe(true);
  });

  it('generates prompts with context', () => {
    const policy = new SocraticPolicy();
    const base = createSocraticState('justice', 'session-6');
    const state: DialogueState = {
      ...base,
      history: [
        { role: 'user', content: 'Justice is fairness.', timestamp: '2025-01-01T00:00:00.000Z' },
        { role: 'assistant', content: 'What makes fairness just?', timestamp: '2025-01-01T00:00:01.000Z' },
      ],
      extractedStructure: {
        ...base.extractedStructure,
        concepts: ['justice'],
      },
    };

    const prompt = policy.generatePrompt(state, 'Justice is impartiality.');
    expect(prompt).toContain('Socratic Dialogue — ELENCHUS Phase');
    expect(prompt).toContain('Topic: justice');
    expect(prompt).toContain('Key Concepts: justice');
  });
});

describe('Dialogue: state management', () => {
  it('creates initial Socratic state', () => {
    const state = createSocraticState('virtue', 'session-7');
    expect(state.mode).toBe('socratic');
    expect(state.phase).toBe('elenchus');
    expect(state.turnCount).toBe(0);
    expect(state.history).toEqual([]);
  });

  it('advances dialogue by adding two turns and updating phase', () => {
    const state = createSocraticState('virtue', 'session-8');
    const updated = advanceDialogue(state, 'Virtue is knowledge.', 'Why do you think that?');
    expect(updated.turnCount).toBe(2);
    expect(updated.history.length).toBe(2);
    expect(updated.history[0].role).toBe('user');
    expect(updated.history[1].role).toBe('assistant');
  });
});

describe('Dialogue: extraction utilities', () => {
  it('extracts questions, claims, and concepts', () => {
    const turn: DialogueTurn = {
      role: 'user',
      content: 'What is Justice? I believe that justice is fairness. Perhaps it seems true that law is order?',
      timestamp: '2025-01-01T00:00:00.000Z',
    };
    const base: ExtractedStructure = { concepts: [], claims: [], questions: [] };
    const extracted = extractStructure(turn, base);
    expect(extracted.questions.length).toBeGreaterThan(0);
    expect(extracted.claims.length).toBeGreaterThan(0);
    expect(extracted.concepts).toContain('justice');
  });

  it('merges structures without duplicates', () => {
    const a: ExtractedStructure = {
      concepts: ['justice'],
      claims: [{ content: 'justice is fairness', modality: 'asserted' }],
      questions: ['What is justice?'],
    };
    const b: ExtractedStructure = {
      concepts: ['justice', 'virtue'],
      claims: [{ content: 'virtue is knowledge', modality: 'asserted' }],
      questions: ['What is justice?', 'Is virtue knowledge?'],
    };

    const merged = mergeStructures(a, b);
    expect(merged.concepts).toEqual(['justice', 'virtue']);
    expect(merged.claims.length).toBe(2);
    expect(merged.questions.length).toBe(2);
  });

  it('summarizes structure with readable sections', () => {
    const structure: ExtractedStructure = {
      concepts: ['justice'],
      claims: [{ content: 'justice is fairness', modality: 'asserted' }],
      questions: ['What is justice?'],
    };

    const summary = summarizeStructure(structure);
    expect(summary).toContain('**Concepts**');
    expect(summary).toContain('**Claims**');
    expect(summary).toContain('**Open Questions**');
  });
});

describe('Dialogue: Hegelian stub', () => {
  it('throws NotImplementedError on policy methods', () => {
    const policy = new HegelianPolicy();
    const state: DialogueState = createSocraticState('being', 'session-9');

    expect(() => policy.getPhase(state)).toThrow(NotImplementedError);
    expect(() => policy.nextPhase(state, 'input')).toThrow(NotImplementedError);
    expect(() => policy.generatePrompt(state, 'input')).toThrow(NotImplementedError);
    expect(() => policy.shouldConclude(state)).toThrow(NotImplementedError);
  });
});

describe('Dialogue: mode selection', () => {
  it('returns Socratic policy for socratic mode', () => {
    const policy = getPolicy('socratic');
    expect(policy).toBeInstanceOf(SocraticPolicy);
  });

  it('returns Hegelian policy for hegelian mode', () => {
    const policy = getPolicy('hegelian');
    expect(policy).toBeInstanceOf(HegelianPolicy);
  });

  it('creates Socratic state via createDialogueState', () => {
    const state = createDialogueState('socratic', 'virtue', 'session-11');
    expect(state.mode).toBe('socratic');
    expect(state.topic).toBe('virtue');
    expect(state.phase).toBe('elenchus');
  });

  it('throws for Hegelian state creation stub', () => {
    expect(() => createDialogueState('hegelian', 'being', 'session-10')).toThrow(NotImplementedError);
  });
});
