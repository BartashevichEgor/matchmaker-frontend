import { tr } from '../../i18n/index';
import { AuthError, type AuthService, type CredentialsInput, type RegisterInput, type ResetPasswordInput, type User, type WebSession } from './auth-types';
import { normalizeEmail, normalizeUsername, registerInputSchema } from './auth-schemas';
import { httpRequest } from '../api/http-client';

type WebTokens = { access_token: string; csrf_token: string };
type ApiError = { detail?: string };
type ApiSession = {
  id: string;
  created_at: string;
  last_used_at: string | null;
  expires_at: number;
  revoked_at: string | null;
  revocation_reason: string | null;
  user_agent: string | null;
};

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1').replace(/\/$/, '');
let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
const CSRF_STORAGE_KEY = 'matchmaker:v1:csrf';
const AUTH_CHANGE_STORAGE_KEY = 'matchmaker:v1:auth-change';
export const AUTH_SESSION_CHANGED_EVENT = 'matchmaker:auth-session-changed';
export const AUTH_SESSION_EXPIRED_EVENT = 'matchmaker:auth-session-expired';
let sessionChangedInAnotherTab = false;

function notifySessionExpired() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
}
if (typeof window !== 'undefined') {
  try { window.localStorage.removeItem('matchmaker:v1:tokens'); } catch { /* Storage may be disabled. */ }
  window.addEventListener('storage', (event) => {
    if (event.key !== AUTH_CHANGE_STORAGE_KEY) return;
    accessToken = null;
    sessionChangedInAnotherTab = true;
    window.dispatchEvent(new Event(AUTH_SESSION_CHANGED_EVENT));
  });
}

function csrfToken() {
  try {
    return window.localStorage.getItem(CSRF_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function clearCsrfToken() {
  try { window.localStorage.removeItem(CSRF_STORAGE_KEY); } catch { /* Storage may be disabled. */ }
}

function errorFromResponse(path: string, status: number, detail?: string, retryAfter?: string | null): AuthError {
  const error = (code: AuthError['code'], message: string) => {
    const result = new AuthError(code, message);
    result.status = status;
    if (retryAfter) {
      const seconds = Number(retryAfter);
      const dateSeconds = (Date.parse(retryAfter) - Date.now()) / 1000;
      if (Number.isFinite(seconds) && seconds >= 0) result.retryAfterSeconds = Math.ceil(seconds);
      else if (Number.isFinite(dateSeconds) && dateSeconds > 0) result.retryAfterSeconds = Math.ceil(dateSeconds);
    }
    return result;
  };
  if (status === 409) {
    if (path !== '/auth/register') return error('conflict', tr('the_record_already_exists_or_conflicts_with_current_data'));
    const usernameConflict = detail?.toLowerCase().includes('username');
    return error(
      usernameConflict ? 'duplicate_username' : 'duplicate_email',
      usernameConflict ? tr('this_username_is_already_taken') : tr('a_user_with_this_email_already_exists'),
    );
  }
  if (status === 400 && path === '/auth/verify-email-link') {
    return error('verification_link_invalid', tr('the_link_is_invalid_or_expired_request_a_new_email'));
  }
  if (status === 400 && path === '/auth/verify-email') {
    return error('verification_code_invalid', tr('the_code_is_invalid_already_used_or_expired_check_your_email_or_r'));
  }
  if (status === 403 && path === '/auth/web/login') return error('email_unverified', tr('verify_your_email_first'));
  if (status === 403) return error('forbidden', tr('could_not_verify_the_request_check_your_session_and_try_again'));
  if (status === 404) return error('not_found', tr('the_requested_data_was_not_found'));
  if (status === 429) return error('rate_limited', tr('too_many_requests_please_try_again_later'));
  if (status >= 500) return error('network_error', tr('the_server_is_temporarily_unavailable_please_try_again'));
  if (status === 401 && path === '/auth/web/refresh') return error('session_expired', tr('session_ended_login'));
  if (status === 401 && path !== '/auth/web/login') return error('session_expired', tr('session_ended_login'));
  if (status === 401) return error('invalid_credentials', tr('incorrect_email_or_password'));
  if (status === 422) return error('validation_error', tr('check_the_information_you_entered'));
  return error(
    'network_error',
    status === 0 ? tr('could_not_connect_to_the_server_check_that_the_backend_is_running') : tr('the_server_is_temporarily_unavailable_please_try_again'),
  );
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await httpRequest(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init.headers },
    });
  } catch {
    throw errorFromResponse(path, 0, undefined);
  }
  const body = await response.json().catch(() => ({})) as ApiError & T;
  if (!response.ok) throw errorFromResponse(path, response.status, body.detail, response.headers.get('Retry-After'));
  return body as T;
}

function updateAccessToken(tokens: WebTokens) {
  try {
    window.localStorage.setItem(CSRF_STORAGE_KEY, tokens.csrf_token);
  } catch (error) {
    throw new AuthError('storage_unavailable', tr('could_not_save_session_data_in_this_window'), error);
  }
  accessToken = tokens.access_token;
  return accessToken;
}

export function getApiAccessToken(): string | null {
  return accessToken;
}

function notifyOtherTabs() {
  try {
    window.localStorage.setItem(AUTH_CHANGE_STORAGE_KEY, `${Date.now()}:${Math.random()}`);
  } catch { /* Cross-tab notification is best effort. */ }
}

export async function refreshAccessToken(): Promise<string> {
  if (sessionChangedInAnotherTab) {
    throw new AuthError('session_changed', tr('your_session_changed_in_another_tab_please_log_in_again'));
  }
  if (refreshPromise) return refreshPromise;
  refreshPromise = request<WebTokens>('/auth/web/refresh', {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-CSRF-Token': csrfToken() },
  }).then((tokens) => {
    if (sessionChangedInAnotherTab) {
      throw new AuthError('session_changed', tr('your_session_changed_in_another_tab_please_log_in_again'));
    }
    return updateAccessToken(tokens);
  }).catch((error: unknown) => {
    accessToken = null;
    if (error instanceof AuthError && error.code === 'session_expired') {
      clearCsrfToken();
      notifyOtherTabs();
      notifySessionExpired();
    }
    throw error;
  }).finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

export async function apiAuthFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (sessionChangedInAnotherTab) {
    throw new AuthError('session_changed', tr('your_session_changed_in_another_tab_please_log_in_again'));
  }
  let token = accessToken;
  if (!token) token = await refreshAccessToken();
  const send = (bearer: string) => {
    const headers = new Headers(init.headers);
    headers.set('Accept', headers.get('Accept') ?? 'application/json');
    headers.set('Authorization', `Bearer ${bearer}`);
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    return httpRequest(`${API_BASE_URL}${path}`, { ...init, headers });
  };
  let response = await send(token);
  if (response.status === 401) {
    token = await refreshAccessToken();
    response = await send(token);
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as ApiError;
    if (response.status === 401) {
      accessToken = null;
      notifySessionExpired();
    }
    throw errorFromResponse(path, response.status, body.detail, response.headers.get('Retry-After'));
  }
  return response;
}

export async function apiAuthRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await apiAuthFetch(path, init);
  const body = await response.json().catch(() => ({})) as T;
  return body;
}

async function register(input: RegisterInput): Promise<User> {
  const parsed = registerInputSchema.safeParse({
    ...input, username: normalizeUsername(input.username), email: normalizeEmail(input.email),
  });
  if (!parsed.success) {
    throw new AuthError('validation_error', parsed.error.issues[0]?.message ?? tr('check_the_information_you_entered'));
  }
  const values = parsed.data;
  await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      username: values.username, email: values.email, password: values.password, mode: values.mode,
    }),
  });
  return { id: '', username: values.username, email: values.email, createdAt: '', onboardingMode: values.mode };
}

async function verifyEmail(email: string, code: string): Promise<void> {
  await request('/auth/verify-email', { method: 'POST', body: JSON.stringify({ email: normalizeEmail(email), code }) });
}

async function verifyEmailLink(email: string, token: string): Promise<void> {
  await request('/auth/verify-email-link', { method: 'POST', body: JSON.stringify({ email: normalizeEmail(email), token }) });
}

async function resendVerification(email: string): Promise<void> {
  await request('/auth/resend-verification', { method: 'POST', body: JSON.stringify({ email: normalizeEmail(email) }) });
}

async function requestPasswordReset(email: string): Promise<void> {
  await request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: normalizeEmail(email) }) });
}

async function resetPassword(input: ResetPasswordInput): Promise<void> {
  await request('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({
      email: normalizeEmail(input.email),
      code: input.code,
      password: input.password,
      password_confirm: input.passwordConfirm,
    }),
  });
}

async function getSessions(): Promise<WebSession[]> {
  const sessions = await apiAuthRequest<ApiSession[]>('/auth/sessions');
  return sessions.map((session) => ({
    id: session.id,
    createdAt: session.created_at,
    lastUsedAt: session.last_used_at,
    expiresAt: session.expires_at,
    revokedAt: session.revoked_at,
    revocationReason: session.revocation_reason,
    userAgent: session.user_agent,
  }));
}

async function revokeSession(sessionId: string): Promise<void> {
  await apiAuthRequest<void>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
}

async function logoutAll(): Promise<void> {
  await apiAuthRequest('/auth/web/logout-all', { method: 'POST', credentials: 'include' });
  accessToken = null;
  clearCsrfToken();
  notifyOtherTabs();
  notifySessionExpired();
}

async function login(input: CredentialsInput): Promise<User> {
  const tokens = await request<WebTokens>('/auth/web/login', {
    method: 'POST', credentials: 'include',
    body: JSON.stringify({ email: normalizeEmail(input.email), password: input.password }),
  });
  sessionChangedInAnotherTab = false;
  notifyOtherTabs();
  try {
    updateAccessToken(tokens);
    const user = await getCurrentUserOrThrow();
    return user;
  } catch (error) {
    accessToken = null;
    throw error;
  }
}

async function getCurrentUserOrThrow(): Promise<User> {
  return apiAuthRequest<User>('/auth/session');
}

async function getCurrentUser(): Promise<User | null> {
  if (!csrfToken()) {
    accessToken = null;
    return null;
  }
  try {
    await refreshAccessToken();
    return await getCurrentUserOrThrow();
  } catch (error) {
    accessToken = null;
    if (error instanceof AuthError && error.code === 'session_expired') return null;
    throw error;
  }
}

async function logout(): Promise<void> {
  try {
    await request('/auth/web/logout', {
      method: 'POST', credentials: 'include', headers: { 'X-CSRF-Token': csrfToken() },
    });
    clearCsrfToken();
  } catch (error) {
    if (error instanceof AuthError && error.code === 'session_expired') {
      clearCsrfToken();
    }
    throw error;
  } finally {
    accessToken = null;
  }
  notifyOtherTabs();
}

export const apiAuthService: AuthService = {
  register, verifyEmail, verifyEmailLink, resendVerification, requestPasswordReset, resetPassword,
  getSessions, revokeSession, logoutAll, login, logout, getCurrentUser,
};
