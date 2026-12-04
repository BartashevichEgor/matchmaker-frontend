import { API_BASE_URL } from './auth/api-auth-service';

export function safeGitHubUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ['github.com', 'www.github.com'].includes(url.hostname.toLowerCase()) ? url.href : null;
  } catch {
    return null;
  }
}

export function safeHttpsUrl(value: string | null) {
  if (!value) return null;
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}

export function safeProjectLogoUrl(value: string | null) {
  if (!value) return null;
  try {
    const base = new URL(API_BASE_URL);
    const url = new URL(value, base);
    return url.protocol === 'https:' || (url.protocol === 'http:' && url.origin === base.origin) ? url.href : null;
  } catch { return null; }
}
