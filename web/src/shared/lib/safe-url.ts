export function safeGitHubUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['github.com', 'www.github.com'].includes(url.hostname.toLowerCase()) ? url.href : null;
  } catch {
    return null;
  }
}
