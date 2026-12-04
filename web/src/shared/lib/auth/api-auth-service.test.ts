import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const originalFetch = globalThis.fetch;

afterEach(() => vi.stubGlobal('fetch', originalFetch));

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
});

describe('apiAuthService web session', () => {
  it('sends photo uploads as multipart without overriding the browser boundary', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: '1', username: 'u', email: 'u@example.com', createdAt: 'now' }), { status: 200 }))
      .mockResolvedValueOnce(new Response('photo', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, apiAuthFetch } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'u@example.com', password: 'password123' });
    const form = new FormData();
    form.append('file', new File(['image'], 'avatar.png', { type: 'image/png' }));

    await apiAuthFetch('/profiles/me/avatar', { method: 'PUT', body: form });

    const headers = new Headers(fetchMock.mock.calls[2][1]?.headers);
    expect(headers.get('Authorization')).toBe('Bearer token');
    expect(headers.get('Content-Type')).toBeNull();
    expect(fetchMock.mock.calls[2][1]?.body).toBe(form);
  });

  it('maps password recovery requests to the existing API contract without putting the code in a URL', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'sent' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'changed' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService } = await import('./api-auth-service');

    await apiAuthService.requestPasswordReset('  USER@Example.com ');
    await apiAuthService.resetPassword({
      email: 'USER@Example.com', code: '123456', password: 'password123', passwordConfirm: 'password123',
    });

    expect(fetchMock.mock.calls[0][0]).toContain('/auth/forgot-password');
    expect(JSON.parse(fetchMock.mock.calls[0][1]?.body as string)).toEqual({ email: 'user@example.com' });
    expect(fetchMock.mock.calls[1][0]).toContain('/auth/reset-password');
    expect(String(fetchMock.mock.calls[1][0])).not.toContain('123456');
    expect(JSON.parse(fetchMock.mock.calls[1][1]?.body as string)).toEqual({
      email: 'user@example.com', code: '123456', password: 'password123', password_confirm: 'password123',
    });
  });

  it('maps session responses and uses protected revoke and logout-all endpoints', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'u1', username: 'user', email: 'u@example.com', createdAt: 'now' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ id: 'session / 1', created_at: '2026-01-01T00:00:00Z', last_used_at: null, expires_at: 1760000000, revoked_at: null, revocation_reason: null, user_agent: 'Browser' }]), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'done' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'u@example.com', password: 'password123' });

    await expect(apiAuthService.getSessions()).resolves.toEqual([{
      id: 'session / 1', createdAt: '2026-01-01T00:00:00Z', lastUsedAt: null,
      expiresAt: 1760000000, revokedAt: null, revocationReason: null, userAgent: 'Browser',
    }]);
    await apiAuthService.revokeSession('session / 1');
    const sessionExpired = vi.fn();
    window.addEventListener('matchmaker:auth-session-expired', sessionExpired);
    await apiAuthService.logoutAll();

    expect(fetchMock.mock.calls[3][0]).toContain('/auth/sessions/session%20%2F%201');
    expect(fetchMock.mock.calls[3][1]?.method).toBe('DELETE');
    expect(fetchMock.mock.calls[4][0]).toContain('/auth/web/logout-all');
    expect(fetchMock.mock.calls[4][1]?.method).toBe('POST');
    expect(fetchMock.mock.calls[4][1]?.credentials).toBe('include');
    expect(localStorage.getItem('matchmaker:v1:csrf')).toBeNull();
    expect(localStorage.getItem('matchmaker:v1:auth-change')).not.toBeNull();
    expect(sessionExpired).toHaveBeenCalledOnce();
    window.removeEventListener('matchmaker:auth-session-expired', sessionExpired);
  });

  it('uses the same-site localhost API origin for local refresh cookies', async () => {
    const { API_BASE_URL } = await import('./api-auth-service');

    expect(API_BASE_URL).toBe('http://localhost:8000/api/v1');
  });

  it('sends registration mode and keeps web tokens out of localStorage', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'sent' }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        access_token: 'memory-access', token_type: 'bearer', expires_in: 900, csrf_token: 'csrf-value',
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        id: '1', username: 'name', email: 'dev@example.com', onboardingMode: 'project', createdAt: '2026-01-01T00:00:00Z',
      }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, getApiAccessToken } = await import('./api-auth-service');

    await apiAuthService.register({ username: 'name', email: 'dev@example.com', password: 'password123', mode: 'project' });
    await apiAuthService.login({ email: 'dev@example.com', password: 'password123' });

    expect(JSON.parse(fetchMock.mock.calls[0][1]?.body as string)).toMatchObject({ mode: 'project' });
    expect(fetchMock.mock.calls[1][0]).toContain('/auth/web/login');
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ credentials: 'include' });
    expect(getApiAccessToken()).toBe('memory-access');
    expect(localStorage.getItem('matchmaker:v1:tokens')).toBeNull();
    expect(localStorage.getItem('matchmaker:v1:csrf')).toBe('csrf-value');
  });

  it('rejects unsupported registration modes before making a request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService } = await import('./api-auth-service');

    await expect(apiAuthService.register({
      username: 'name', email: 'dev@example.com', password: 'password123', mode: 'both' as 'developer',
    })).rejects.toMatchObject({ code: 'validation_error' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes once after 401 and retries the authenticated request once', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'old', csrf_token: 'csrf-old' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: '1', username: 'n', email: 'a@b.com', createdAt: 'now' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'expired' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'new', csrf_token: 'csrf-new' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, apiAuthRequest } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'a@b.com', password: 'password123' });

    await expect(apiAuthRequest('/profiles')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(fetchMock.mock.calls[3][0]).toContain('/auth/web/refresh');
    expect(new Headers(fetchMock.mock.calls[4][1]?.headers).get('Authorization')).toBe('Bearer new');
  });

  it('keeps the refresh retry when returning an authenticated raw response', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'old', csrf_token: 'csrf-old' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: '1', username: 'n', email: 'a@b.com', createdAt: 'now' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'expired' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'new', csrf_token: 'csrf-new' }), { status: 200 }))
      .mockResolvedValueOnce(new Response('photo', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, apiAuthFetch } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'a@b.com', password: 'password123' });

    await expect(apiAuthFetch('/profiles/me/avatar')).resolves.toMatchObject({ status: 200 });
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(new Headers(fetchMock.mock.calls[4][1]?.headers).get('Authorization')).toBe('Bearer new');
  });

  it('maps rate limits and preserves Retry-After for feature clients', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'slow down' }), { status: 429, headers: { 'Retry-After': '30' } }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthRequest } = await import('./api-auth-service');

    await expect(apiAuthRequest('/projects')).rejects.toMatchObject({
      code: 'rate_limited', status: 429, retryAfterSeconds: 30,
    });
  });

  it.each([
    [403, 'forbidden'],
    [404, 'not_found'],
    [409, 'conflict'],
  ] as const)('maps HTTP %s responses to typed errors', async (status, code) => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'private server detail' }), { status }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthRequest } = await import('./api-auth-service');

    await expect(apiAuthRequest('/projects')).rejects.toMatchObject({ code, status });
  });

  it('sends JSON content type for authenticated card writes', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthRequest } = await import('./api-auth-service');

    await apiAuthRequest('/profiles/me', { method: 'PATCH', body: JSON.stringify({ bio: 'Profile' }) });

    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get('Content-Type')).toBe('application/json');
  });

  it('clears the in-memory access token when refresh fails', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'old', csrf_token: 'csrf-old' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: '1', username: 'n', email: 'a@b.com', createdAt: 'now' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'expired' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'invalid refresh' }), { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, apiAuthRequest, getApiAccessToken } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'a@b.com', password: 'password123' });
    const expiredEvent = vi.fn();
    window.addEventListener('matchmaker:auth-session-expired', expiredEvent);

    await expect(apiAuthRequest('/profiles')).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(getApiAccessToken()).toBeNull();
    expect(localStorage.getItem('matchmaker:v1:auth-change')).not.toBeNull();
    expect(expiredEvent).toHaveBeenCalledOnce();
    window.removeEventListener('matchmaker:auth-session-expired', expiredEvent);
  });

  it('sends verification code, link and resend credentials only in POST bodies', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValue(new Response(JSON.stringify({ message: 'ok' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService } = await import('./api-auth-service');

    await apiAuthService.verifyEmail(' User@Example.com ', '123456');
    await apiAuthService.verifyEmailLink('User@Example.com', 'opaque-secret');
    await apiAuthService.resendVerification(' User@Example.com ');

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      expect.stringContaining('/auth/verify-email'),
      expect.stringContaining('/auth/verify-email-link'),
      expect.stringContaining('/auth/resend-verification'),
    ]);
    expect(fetchMock.mock.calls.map(([, init]) => JSON.parse(init?.body as string))).toEqual([
      { email: 'user@example.com', code: '123456' },
      { email: 'user@example.com', token: 'opaque-secret' },
      { email: 'user@example.com' },
    ]);
  });

  it('explains an invalid verification code instead of reporting a server outage', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Invalid or expired verification credential' }), { status: 400 }),
    ));
    const { apiAuthService } = await import('./api-auth-service');

    await expect(apiAuthService.verifyEmail('user@example.com', '123456')).rejects.toMatchObject({
      code: 'verification_code_invalid',
      message: 'Код неверен, уже использован или срок его действия истёк. Проверьте письмо или запросите новый код.',
      status: 400,
    });
  });

  it('logs out through the web cookie endpoint and clears client session state', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'active', csrf_token: 'csrf-value' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: '1', username: 'n', email: 'a@b.com', createdAt: 'now' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Session ended.' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, getApiAccessToken } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'a@b.com', password: 'password123' });

    await apiAuthService.logout();
    expect(fetchMock.mock.calls[2][0]).toContain('/auth/web/logout');
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ credentials: 'include' });
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('X-CSRF-Token')).toBe('csrf-value');
    expect(getApiAccessToken()).toBeNull();
    expect(localStorage.getItem('matchmaker:v1:csrf')).toBeNull();
  });

  it('keeps the refresh CSRF value after a temporary server failure', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'active', csrf_token: 'csrf-value' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: '1', username: 'n', email: 'a@b.com', createdAt: 'now' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'expired' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'temporarily unavailable' }), { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, apiAuthRequest, getApiAccessToken } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'a@b.com', password: 'password123' });

    await expect(apiAuthRequest('/profiles')).rejects.toThrow();
    expect(getApiAccessToken()).toBeNull();
    expect(localStorage.getItem('matchmaker:v1:csrf')).toBe('csrf-value');
  });

  it('keeps CSRF state and does not report a refresh 403 as an unverified email', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'active', csrf_token: 'csrf-value' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: '1', username: 'n', email: 'a@b.com', createdAt: 'now' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'csrf mismatch' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'origin rejected' }), { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, apiAuthRequest } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'a@b.com', password: 'password123' });

    await expect(apiAuthRequest('/profiles')).rejects.toMatchObject({ code: 'forbidden' });
    expect(localStorage.getItem('matchmaker:v1:csrf')).toBe('csrf-value');
  });

  it('invalidates the in-memory session after a cross-tab session change', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'active', csrf_token: 'csrf-value' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: '1', username: 'n', email: 'a@b.com', createdAt: 'now' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService, apiAuthRequest, getApiAccessToken } = await import('./api-auth-service');
    await apiAuthService.login({ email: 'a@b.com', password: 'password123' });

    window.dispatchEvent(new StorageEvent('storage', { key: 'matchmaker:v1:auth-change', newValue: 'changed' }));

    expect(getApiAccessToken()).toBeNull();
    await expect(apiAuthRequest('/profiles')).rejects.toMatchObject({ code: 'session_changed' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('notifies other tabs as soon as login succeeds, even if session lookup fails', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'new-account', csrf_token: 'csrf-new' }), { status: 200 }))
      .mockImplementationOnce(async () => {
        expect(localStorage.getItem('matchmaker:v1:auth-change')).not.toBeNull();
        return new Response(JSON.stringify({ detail: 'temporarily unavailable' }), { status: 503 });
      });
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService } = await import('./api-auth-service');

    await expect(apiAuthService.login({ email: 'new@example.com', password: 'password123' }))
      .rejects.toMatchObject({ code: 'network_error' });
    expect(localStorage.getItem('matchmaker:v1:auth-change')).not.toBeNull();
  });

  it('treats expired refresh as a guest but propagates temporary session lookup failures', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'expired' }), { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    localStorage.setItem('matchmaker:v1:csrf', 'csrf-value');
    const { apiAuthService } = await import('./api-auth-service');
    await expect(apiAuthService.getCurrentUser()).resolves.toBeNull();

    vi.resetModules();
    localStorage.setItem('matchmaker:v1:csrf', 'csrf-value');
    const unavailableFetch = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ detail: 'temporarily unavailable' }), { status: 503 }));
    vi.stubGlobal('fetch', unavailableFetch);
    const unavailableService = await import('./api-auth-service');
    await expect(unavailableService.apiAuthService.getCurrentUser()).rejects.toMatchObject({ code: 'network_error' });
  });

  it('treats a missing CSRF token as a guest without making a refresh request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { apiAuthService } = await import('./api-auth-service');

    await expect(apiAuthService.getCurrentUser()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not expose server error details to the UI', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'database password should not be exposed' }), { status: 500 }),
    ));
    const { apiAuthService } = await import('./api-auth-service');

    await expect(apiAuthService.resendVerification('user@example.com'))
      .rejects.toMatchObject({ code: 'network_error', message: 'Сервер временно недоступен. Попробуйте ещё раз.' });
  });
});
