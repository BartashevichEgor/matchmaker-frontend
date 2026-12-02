import { afterEach, describe, expect, it, vi } from 'vitest';
import { httpRequest } from './http-client';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('httpRequest', () => {
  it('adds a request ID and omits cookies unless a caller explicitly opts in', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);

    await httpRequest(`${window.location.origin}/api/data`);

    const [, init] = fetchMock.mock.calls[0]!;
    expect(new Headers(init.headers).get('X-Request-ID')).toBeTruthy();
    expect(init).toMatchObject({ credentials: 'omit', redirect: 'error' });
  });

  it('does not add a custom CORS header to cross-origin API requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);

    await httpRequest('http://localhost:8000/api/data');

    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).has('X-Request-ID')).toBe(false);
  });

  it('maps unreachable API errors without leaking the original fetch message', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private network detail')));

    await expect(httpRequest('http://localhost/api/data')).rejects.toMatchObject({
      name: 'ApiTransportError', reason: 'offline', message: 'Could not reach the API.',
    });
    expect(warning).toHaveBeenCalledWith('API request failed', expect.objectContaining({ reason: 'offline' }));
    expect(JSON.stringify(warning.mock.calls)).not.toContain('private network detail');
  });

  it('aborts a request after the configured timeout', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
    })));
    const pending = httpRequest('http://localhost/api/data');
    const assertion = expect(pending).rejects.toMatchObject({ name: 'ApiTransportError', reason: 'timeout' });
    await vi.advanceTimersByTimeAsync(15_000);

    await assertion;
  });
});
