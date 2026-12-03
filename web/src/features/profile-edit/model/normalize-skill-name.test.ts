import { describe, expect, it } from 'vitest';
import { normalizeSkillName } from './normalize-skill-name';

describe('normalizeSkillName', () => {
  it.each([
    ['sql', 'sql'],
    [' SQL ', 'sql'],
    ['rEaCt', 'react'],
    ['  PostgreSQL  ', 'postgresql'],
    ['FIGMA', 'figma'],
  ])('normalizes %j for exact catalog matching', (input, expected) => {
    expect(normalizeSkillName(input)).toBe(expected);
  });

  it('keeps distinct names distinct instead of matching by substring', () => {
    expect(normalizeSkillName('SQL')).not.toBe(normalizeSkillName('SQLite'));
  });
});
