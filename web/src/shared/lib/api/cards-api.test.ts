import { afterEach, describe, expect, it, vi } from 'vitest';
import { getProjects } from './cards-api';

describe('cards API paging', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('bounds pagination to the backend-supported range', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const body = url.includes('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' } : [];
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    await getProjects({ offset: -10, limit: 500 });
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/projects?offset=0&limit=100'))).toBe(true);
  });
});
