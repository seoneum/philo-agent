import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Prompt Templates', () => {
  const promptsDir = path.join(__dirname, '../skill/prompts');
  const files = [
    'system.md',
    'socratic.md',
    'hegelian.md',
    'output-obsidian.md'
  ];

  it('should have all 4 prompt files', () => {
    files.forEach(file => {
      const filePath = path.join(promptsDir, file);
      expect(fs.existsSync(filePath)).toBe(true);
    });
  });

  it('should have non-empty prompt files', () => {
    files.forEach(file => {
      const filePath = path.join(promptsDir, file);
      const stats = fs.statSync(filePath);
      expect(stats.size).toBeGreaterThan(0);
    });
  });

  it('system.md should contain "Socratic" keyword', () => {
    const filePath = path.join(promptsDir, 'system.md');
    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content).toContain('Socratic');
  });

  it('hegelian.md should contain "Coming Soon" keyword', () => {
    const filePath = path.join(promptsDir, 'hegelian.md');
    const content = fs.readFileSync(filePath, 'utf-8');
    expect(content).toContain('Coming Soon');
  });
});
