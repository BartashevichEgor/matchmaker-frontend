import { afterEach, describe, expect, it, vi } from 'vitest';
import { getProjects, getRecommendedCandidates, getRecommendedProjects, searchSkills, setProjectStatus } from './cards-api';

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

  it('loads recommendations with the backend-supported actor context and paging', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const body = url.includes('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' } : [];
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    await getRecommendedProjects({ role_id: 4, offset: 20, limit: 20 });
    await getRecommendedCandidates(9, { role_id: 3, offset: 0, limit: 500 });

    const urls = fetchMock.mock.calls.map(([input]) => String(input));
    expect(urls.some((url) => url.includes('/recommendations/projects?role_id=4&offset=20&limit=20'))).toBe(true);
    expect(urls.some((url) => url.includes('/projects/9/recommendations/candidates?role_id=3&offset=0&limit=100'))).toBe(true);
  });

  it('searches the canonical skill catalog with an encoded query', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const body = url.includes('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' } : [];
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    await searchSkills('C++ & SQL');

    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/skills?q=C%2B%2B+%26+SQL&offset=0&limit=100'))).toBe(true);
  });

  it('patches a project with the requested open or closed status', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = url.includes('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' } : { id: 9, status: 'closed' };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    await setProjectStatus(9, 'closed');
    expect(fetchMock.mock.calls.some(([input, init]) => String(input).includes('/projects/9/status') && init?.method === 'PATCH' && init.body === JSON.stringify({ status: 'closed' }))).toBe(true);
  });
});
