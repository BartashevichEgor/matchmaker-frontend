import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { MatchRead } from './matching-api';
import {
  getMatch,
  getMatches,
  getNotifications,
  getUnreadCount,
  joinMatch,
  markAllNotificationsRead,
  markNotificationRead,
  swipeDeveloperToProject,
  swipeProjectToDeveloper,
} from './matching-api';

describe('matching API', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('types membership state as booleans', () => {
    expectTypeOf<MatchRead['candidate_joined']>().toEqualTypeOf<boolean>();
    expectTypeOf<MatchRead['candidate_can_join']>().toEqualTypeOf<boolean>();
  });

  it('keeps the two swipe actor contexts distinct', async () => {
    const fetchMock = stubApi({ decision: 'like', match: null });
    await swipeDeveloperToProject(12, 'like');
    await swipeProjectToDeveloper(12, 34, 'pass');

    const calls = fetchMock.mock.calls.filter(([input]) => !String(input).includes('/auth/web/refresh'));
    expect(calls[0]?.[0]).toContain('/projects/12/my-swipe');
    expect(calls[0]?.[1]).toMatchObject({ method: 'PUT', body: JSON.stringify({ decision: 'like' }) });
    expect(calls[1]?.[0]).toContain('/projects/12/candidates/34/swipe');
    expect(calls[1]?.[1]).toMatchObject({ method: 'PUT', body: JSON.stringify({ decision: 'pass' }) });
  });

  it('uses the documented MatchRead and notification endpoints', async () => {
    const fetchMock = stubApi([]);
    await getMatches(-10, 500);
    await getMatch(7);
    await getNotifications(20, 20);
    await getUnreadCount();
    await markNotificationRead(9);
    await markAllNotificationsRead();

    const urls = fetchMock.mock.calls.map(([input]) => String(input)).filter((url) => !url.includes('/auth/web/refresh'));
    expect(urls.some((url) => url.includes('/matches?offset=0&limit=100'))).toBe(true);
    expect(urls.some((url) => url.includes('/matches/7'))).toBe(true);
    expect(urls.some((url) => url.includes('/notifications?offset=20&limit=20'))).toBe(true);
    expect(urls.some((url) => url.includes('/notifications/unread-count'))).toBe(true);
    expect(fetchMock.mock.calls.some(([input, init]) => String(input).includes('/notifications/9/read') && init?.method === 'PATCH')).toBe(true);
    expect(fetchMock.mock.calls.some(([input, init]) => String(input).includes('/notifications/read-all') && init?.method === 'POST')).toBe(true);
  });

  it('posts a join request for one match id', async () => {
    const fetchMock = stubApi({ message: 'joined' });
    await joinMatch(42);
    expect(fetchMock.mock.calls.some(([input, init]) => String(input).includes('/matches/42/join') && init?.method === 'POST')).toBe(true);
  });
});

function stubApi(body: unknown) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = String(input);
    return new Response(JSON.stringify(url.includes('/auth/web/refresh') ? { access_token: 'access', csrf_token: 'csrf' } : body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
