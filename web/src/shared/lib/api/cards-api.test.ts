import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSkill, getProject, getProjects, getPublicProfile, getRecommendedCandidates, getRecommendedProjects, searchSkills, setProjectStatus } from './cards-api';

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

  it('creates a skill with a trimmed name and returns the canonical catalog item', async () => {
    const created = { id: 38, name: 'Custom skill' };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const body = url.includes('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' } : created;
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(createSkill('  Custom skill  ')).resolves.toEqual(created);

    const createRequest = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/skills'));
    expect(createRequest?.[1]?.method).toBe('POST');
    expect(createRequest?.[1]?.body).toBe(JSON.stringify({ name: 'Custom skill' }));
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

  it('loads public profile and project details from their ID-specific routes', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      const body = url.pathname.endsWith('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' }
        : url.pathname.endsWith('/profiles/42') ? { user_id: 42, username: 'dev', first_name: 'Ada', last_name: 'Lovelace', bio: 'Profile', github_url: null, experience: '', interests: '', role_id: 1, work_format: 'remote', skills: [] }
          : { id: 9, owner_id: 2, title: 'Project', description: 'Description', status: 'open', created_at: '', updated_at: '', skills: [], role_ids: [], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
      return new Response(JSON.stringify(body), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await getPublicProfile(42)).toMatchObject({ user_id: 42, username: 'dev' });
    expect(await getProject(9)).toMatchObject({ id: 9, title: 'Project' });
    const paths = fetchMock.mock.calls.map(([input]) => new URL(String(input)).pathname);
    expect(paths).toContain('/api/v1/profiles/42');
    expect(paths).toContain('/api/v1/projects/9');
  });
});
