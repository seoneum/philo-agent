import { describe, it, expect, beforeEach } from 'vitest';
import { MockFileSystem } from '../src/adapters/mock/mock-filesystem.js';
import type { IFileSystem } from '../src/ports/filesystem.js';
import { ObsidianPublisher } from '../src/obsidian/publisher.js';
import { generateFrontmatter, formatWikilink, formatCitation } from '../src/obsidian/templates.js';
import type { SessionMetadata, ConceptMetadata } from '../src/obsidian/templates.js';
import type { Concept, Claim } from '../src/memory/graph.js';
import type { DialogueState } from '../src/dialogue/types.js';

describe('Obsidian: templates', () => {
  describe('generateFrontmatter', () => {
    it('generates valid YAML frontmatter for session', () => {
      const metadata: SessionMetadata = {
        sessionId: 'sess-123',
        topic: 'Virtue Ethics',
        mode: 'socratic',
        date: '2026-02-10',
        turnCount: 5,
        tags: ['ethics', 'virtue'],
      };

      const result = generateFrontmatter('session', metadata);

      expect(result).toContain('---');
      expect(result).toContain('type: dialogue-session');
      expect(result).toContain('session-id: "sess-123"');
      expect(result).toContain('topic: "Virtue Ethics"');
      expect(result).toContain('mode: socratic');
      expect(result).toContain('date: 2026-02-10');
      expect(result).toContain('turn-count: 5');
      expect(result).toContain('tags:');
      expect(result).toContain('  - ethics');
      expect(result).toContain('  - virtue');
      expect(result.startsWith('---\n')).toBe(true);
      expect(result.includes('\n---\n')).toBe(true);
    });

    it('generates valid YAML frontmatter for concept', () => {
      const metadata: ConceptMetadata = {
        conceptId: 'concept-456',
        name: 'Virtue',
        sessionId: 'sess-123',
        date: '2026-02-10',
        tags: ['concept', 'ethics'],
        relatedConcepts: ['Justice', 'Temperance'],
      };

      const result = generateFrontmatter('concept', metadata);

      expect(result).toContain('---');
      expect(result).toContain('type: philosophical-concept');
      expect(result).toContain('concept-id: "concept-456"');
      expect(result).toContain('name: "Virtue"');
      expect(result).toContain('session-id: "sess-123"');
      expect(result).toContain('date: 2026-02-10');
      expect(result).toContain('tags:');
      expect(result).toContain('  - concept');
      expect(result).toContain('related-concepts:');
      expect(result).toContain('  - "Justice"');
      expect(result).toContain('  - "Temperance"');
    });

    it('generates frontmatter without optional fields', () => {
      const metadata: SessionMetadata = {
        sessionId: 'sess-789',
        topic: 'Epistemology',
        mode: 'hegelian',
        date: '2026-02-10',
        turnCount: 3,
      };

      const result = generateFrontmatter('session', metadata);

      expect(result).toContain('session-id: "sess-789"');
      expect(result).not.toContain('tags:');
    });
  });

  describe('formatWikilink', () => {
    it('formats simple wikilink', () => {
      const result = formatWikilink('Virtue');
      expect(result).toBe('[[Virtue]]');
    });

    it('formats wikilink with display text', () => {
      const result = formatWikilink('Virtue Ethics', 'virtue');
      expect(result).toBe('[[Virtue Ethics|virtue]]');
    });

    it('omits display text if same as target', () => {
      const result = formatWikilink('Virtue', 'Virtue');
      expect(result).toBe('[[Virtue]]');
    });
  });

  describe('formatCitation', () => {
    it('formats citation without section', () => {
      const result = formatCitation('SEP: Virtue Ethics');
      expect(result).toBe('> [!cite] SEP: Virtue Ethics');
    });

    it('formats citation with section', () => {
      const result = formatCitation('SEP: Virtue Ethics', '2.1');
      expect(result).toBe('> [!cite] SEP: Virtue Ethics § 2.1');
    });
  });
});

describe('Obsidian: publisher', () => {
  let fs: IFileSystem;
  let publisher: ObsidianPublisher;

  beforeEach(() => {
    fs = new MockFileSystem();
    publisher = new ObsidianPublisher(fs);
  });

  describe('publishSessionNote', () => {
    it('creates session note with dialogue history', async () => {
      const state: DialogueState = {
        mode: 'socratic',
        phase: 'elenchus',
        topic: 'What is virtue?',
        turnCount: 2,
        sessionId: 'sess-abc123',
        history: [
          {
            role: 'user',
            content: 'What is virtue?',
            timestamp: '2026-02-10T10:00:00Z',
            phase: 'elenchus',
          },
          {
            role: 'assistant',
            content: 'Let us examine this together.',
            timestamp: '2026-02-10T10:00:30Z',
            phase: 'elenchus',
          },
        ],
        extractedStructure: {
          concepts: ['Virtue', 'Excellence'],
          claims: [{ content: 'Virtue is excellence', modality: 'considered' }],
          questions: ['What is the nature of virtue?'],
        },
      };

      const filepath = await publisher.publishSessionNote({
        state,
        vaultPath: '/vault',
      });

      expect(filepath).toContain('/vault/sessions/');
      expect(filepath).toContain('.md');

      const content = await fs.readFile(filepath);

      expect(content).toContain('---');
      expect(content).toContain('type: dialogue-session');
      expect(content).toContain('session-id: "sess-abc123"');
      expect(content).toContain('topic: "What is virtue?"');
      expect(content).toContain('# What is virtue?');
      expect(content).toContain('## Key Concepts');
      expect(content).toContain('[[Virtue]]');
      expect(content).toContain('[[Excellence]]');
      expect(content).toContain('## Questions Explored');
      expect(content).toContain('What is the nature of virtue?');
      expect(content).toContain('## Dialogue');
      expect(content).toContain('**User**');
      expect(content).toContain('What is virtue?');
      expect(content).toContain('**Assistant**');
      expect(content).toContain('Let us examine this together.');
      expect(content).toContain('## Claims');
      expect(content).toContain('[considered] Virtue is excellence');
    });

    it('is idempotent - same input produces same output', async () => {
      const state: DialogueState = {
        mode: 'socratic',
        phase: 'maieutics',
        topic: 'Justice',
        turnCount: 1,
        sessionId: 'sess-xyz',
        history: [
          {
            role: 'user',
            content: 'What is justice?',
            timestamp: '2026-02-10T11:00:00Z',
          },
        ],
        extractedStructure: {
          concepts: [],
          claims: [],
          questions: [],
        },
      };

      const filepath1 = await publisher.publishSessionNote({
        state,
        vaultPath: '/vault',
      });
      const content1 = await fs.readFile(filepath1);

      const filepath2 = await publisher.publishSessionNote({
        state,
        vaultPath: '/vault',
      });
      const content2 = await fs.readFile(filepath2);

      expect(filepath1).toBe(filepath2);
      expect(content1).toBe(content2);
    });
  });

  describe('publishConceptNote', () => {
    it('creates concept note with linked claims', async () => {
      const concept: Concept = {
        conceptId: 'concept-123',
        name: 'Virtue',
        definition: 'Excellence of character',
        sessionId: 'sess-abc',
        userId: 'user-1',
        createdAt: '2026-02-10T10:00:00Z',
      };

      const linkedClaims: Claim[] = [
        {
          claimId: 'claim-1',
          content: 'Virtue is knowledge',
          modality: 'asserted',
          sessionId: 'sess-abc',
          userId: 'user-1',
          createdAt: '2026-02-10T10:05:00Z',
        },
        {
          claimId: 'claim-2',
          content: 'Virtue can be taught',
          modality: 'considered',
          sessionId: 'sess-abc',
          userId: 'user-1',
          createdAt: '2026-02-10T10:06:00Z',
        },
      ];

      const filepath = await publisher.publishConceptNote({
        concept,
        linkedClaims,
        vaultPath: '/vault',
        relatedConcepts: ['Justice', 'Temperance'],
        sources: [
          { source: 'SEP: Virtue Ethics', section: '1.2' },
          { source: 'Plato, Meno' },
        ],
      });

      expect(filepath).toContain('/vault/concepts/');
      expect(filepath).toContain('virtue.md');

      const content = await fs.readFile(filepath);

      expect(content).toContain('---');
      expect(content).toContain('type: philosophical-concept');
      expect(content).toContain('concept-id: "concept-123"');
      expect(content).toContain('# Virtue');
      expect(content).toContain('## Definition');
      expect(content).toContain('Excellence of character');
      expect(content).toContain('## Related Concepts');
      expect(content).toContain('[[Justice]]');
      expect(content).toContain('[[Temperance]]');
      expect(content).toContain('## Linked Claims');
      expect(content).toContain('[asserted] Virtue is knowledge');
      expect(content).toContain('[considered] Virtue can be taught');
      expect(content).toContain('## Sources');
      expect(content).toContain('> [!cite] SEP: Virtue Ethics § 1.2');
      expect(content).toContain('> [!cite] Plato, Meno');
    });

    it('handles minimal concept data', async () => {
      const concept: Concept = {
        conceptId: 'concept-456',
        name: 'Justice',
        sessionId: 'sess-xyz',
        userId: 'user-1',
        createdAt: '2026-02-10T12:00:00Z',
      };

      const filepath = await publisher.publishConceptNote({
        concept,
        linkedClaims: [],
        vaultPath: '/vault',
      });

      const content = await fs.readFile(filepath);

      expect(content).toContain('# Justice');
      expect(content).not.toContain('## Definition');
      expect(content).not.toContain('## Related Concepts');
      expect(content).not.toContain('## Linked Claims');
      expect(content).not.toContain('## Sources');
    });

    it('is idempotent - overwrites with same content', async () => {
      const concept: Concept = {
        conceptId: 'concept-789',
        name: 'Temperance',
        definition: 'Moderation in all things',
        sessionId: 'sess-123',
        userId: 'user-1',
        createdAt: '2026-02-10T13:00:00Z',
      };

      const filepath1 = await publisher.publishConceptNote({
        concept,
        linkedClaims: [],
        vaultPath: '/vault',
      });
      const content1 = await fs.readFile(filepath1);

      const filepath2 = await publisher.publishConceptNote({
        concept,
        linkedClaims: [],
        vaultPath: '/vault',
      });
      const content2 = await fs.readFile(filepath2);

      expect(filepath1).toBe(filepath2);
      expect(content1).toBe(content2);
    });

    it('sanitizes filenames properly', async () => {
      const concept: Concept = {
        conceptId: 'concept-special',
        name: 'What is Truth?',
        sessionId: 'sess-special',
        userId: 'user-1',
        createdAt: '2026-02-10T14:00:00Z',
      };

      const filepath = await publisher.publishConceptNote({
        concept,
        linkedClaims: [],
        vaultPath: '/vault',
      });

      expect(filepath).toContain('what_is_truth.md');
      expect(filepath).not.toContain('?');
    });
  });
});
