import { describe, expect, it } from 'vitest';
import { safeGitHubUrl, safeProjectLogoUrl } from './safe-url';

describe('safeGitHubUrl', () => {
  it('allows only HTTPS GitHub links', () => {
    expect(safeGitHubUrl('https://github.com/example')).toBe('https://github.com/example');
    expect(safeGitHubUrl('javascript:alert(1)')).toBeNull();
    expect(safeGitHubUrl('http://github.com/example')).toBeNull();
    expect(safeGitHubUrl('https://attacker.example/profile')).toBeNull();
  });
});

describe('safeProjectLogoUrl', () => {
  it('allows same-origin media and rejects external or credentialed sources', () => {
    expect(safeProjectLogoUrl('/media/projects/9/logo.png')).toBe('http://localhost:8000/media/projects/9/logo.png');
    expect(safeProjectLogoUrl('https://tracker.example/logo.png')).toBeNull();
    expect(safeProjectLogoUrl('http://user:password@localhost:8000/logo.png')).toBeNull();
  });
});
