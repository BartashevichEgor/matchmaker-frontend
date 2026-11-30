import { describe, expect, it } from 'vitest';
import { safeGitHubUrl } from './safe-url';

describe('safeGitHubUrl', () => {
  it('allows only HTTPS GitHub links', () => {
    expect(safeGitHubUrl('https://github.com/example')).toBe('https://github.com/example');
    expect(safeGitHubUrl('javascript:alert(1)')).toBeNull();
    expect(safeGitHubUrl('http://github.com/example')).toBeNull();
    expect(safeGitHubUrl('https://attacker.example/profile')).toBeNull();
  });
});
