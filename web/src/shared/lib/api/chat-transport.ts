import { tr } from '../../i18n/index';
import { getApiAccessToken, refreshAccessToken } from '../auth/api-auth-service';
import { AuthError } from '../auth/auth-types';
import { httpRequest } from './http-client';

export class ChatClientError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ChatClientError';
  }
}

const CHAT_BASE_URL = (import.meta.env.VITE_CHAT_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export function chatBaseUrl() {
  const url = new URL(CHAT_BASE_URL || '/', window.location.href);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash
    || (window.location.protocol === 'https:' && url.protocol !== 'https:')) {
    throw new ChatClientError(0, tr('the_chat_service_address_is_configured_insecurely'));
  }
  return url.toString().replace(/\/$/, '');
}

export async function chatRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const baseUrl = chatBaseUrl();
  const send = async (token: string) => {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    headers.set('Content-Type', 'application/json');
    headers.set('Authorization', `Bearer ${token}`);
    return httpRequest(`${baseUrl}${path}`, { ...init, headers, credentials: 'omit' });
  };
  let response: Response;
  try {
    let token = getApiAccessToken() ?? await refreshAccessToken();
    response = await send(token);
    if (response.status === 401) {
      token = await refreshAccessToken();
      response = await send(token);
    }
  } catch (cause) {
    if (cause instanceof AuthError && ['session_expired', 'session_changed'].includes(cause.code)) {
      throw new ChatClientError(401, tr('your_session_ended_please_log_in_again'));
    }
    throw new ChatClientError(0, tr('chat_service_is_temporarily_unavailable_please_try_again'));
  }
  if (!response.ok) {
    const message = response.status === 401 ? tr('your_session_ended_please_log_in_again')
      : response.status === 403 || response.status === 404 ? tr('you_do_not_have_access_to_this_chat')
        : response.status === 429 ? tr('too_many_messages_please_try_again_later')
          : tr('could_not_complete_the_chat_request_please_try_again');
    throw new ChatClientError(response.status, message);
  }
  try { return await response.json(); }
  catch { throw new ChatClientError(0, tr('the_chat_service_returned_an_invalid_response')); }
}
