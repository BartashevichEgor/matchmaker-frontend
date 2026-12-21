import { tr } from '../../i18n/index';
import { z } from 'zod';
import { getApiAccessToken, refreshAccessToken } from '../auth/api-auth-service';
import { AuthError } from '../auth/auth-types';
import { httpRequest } from './http-client';

export type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_user_id: number;
  client_message_id: string;
  body: string;
  created_at: string;
};

export type ChatConversation = {
  id: string;
  match_id: number;
  unread_count: number;
  last_message: ChatMessage | null;
  project: { id: number; title: string };
  candidate: { user_id: number; display_name: string; headline: string | null };
};

export type ChatPage = { messages: ChatMessage[]; next_cursor: string | null; unread_count: number };
export type ChatErrorEvent = { type: 'error'; code: string; retry_after_seconds?: number };
export type ChatSocketEvent =
  | { type: 'authenticated'; conversation_id: string }
  | { type: 'message'; message: ChatMessage }
  | { type: 'message_ack'; client_message_id: string; duplicate: boolean; message: ChatMessage }
  | { type: 'read'; unread_count: number }
  | ChatErrorEvent;

export class ChatClientError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ChatClientError';
  }
}

const CHAT_BASE_URL = (import.meta.env.VITE_CHAT_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const messageSchema = z.object({
  id: z.string(), conversation_id: z.string().regex(/^match:[1-9]\d{0,17}$/), sender_user_id: z.number().int().positive(),
  client_message_id: z.string().min(1).max(128), body: z.string().max(4000),
  created_at: z.string().refine((value) => Number.isFinite(Date.parse(value))),
});
const conversationSchema = z.object({
  id: z.string().regex(/^match:[1-9]\d{0,17}$/), match_id: z.number().int().positive(), unread_count: z.number().int().nonnegative(),
  last_message: messageSchema.nullable(), project: z.object({ id: z.number().int().positive(), title: z.string() }),
  candidate: z.object({ user_id: z.number().int().positive(), display_name: z.string(), headline: z.string().nullable() }),
});

function parseResponse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ChatClientError(0, tr('the_chat_service_returned_an_invalid_response'));
  return result.data;
}

function chatBaseUrl() {
  const url = new URL(CHAT_BASE_URL || '/', window.location.href);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash
    || (window.location.protocol === 'https:' && url.protocol !== 'https:')) {
    throw new ChatClientError(0, tr('the_chat_service_address_is_configured_insecurely'));
  }
  return url.toString().replace(/\/$/, '');
}

async function chatRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const baseUrl = chatBaseUrl();
  const send = async (token: string) => {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    headers.set('Content-Type', 'application/json');
    headers.set('Authorization', `Bearer ${token}`);
    return httpRequest(`${baseUrl}${path}`, { ...init, headers, credentials: 'omit' });
  };
  let token: string;
  let response: Response;
  try {
    token = getApiAccessToken() ?? await refreshAccessToken();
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

function conversationPath(conversationId: string) {
  if (!/^match:[1-9]\d{0,17}$/.test(conversationId)) throw new ChatClientError(404, tr('you_do_not_have_access_to_this_chat'));
  return `/chat/conversations/${encodeURIComponent(conversationId)}`;
}

export async function listConversations(signal?: AbortSignal) {
  return parseResponse(z.array(conversationSchema), await chatRequest('/chat/conversations', { signal }));
}

export async function listMessages(conversationId: string, cursor?: string, limit = 50, signal?: AbortSignal) {
  const boundedLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.floor(limit))) : 50;
  const params = new URLSearchParams({ limit: String(boundedLimit) });
  if (cursor) params.set('cursor', cursor);
  const schema = z.object({ messages: z.array(messageSchema), next_cursor: z.string().max(512).nullable(), unread_count: z.number().int().nonnegative() });
  return parseResponse(schema, await chatRequest(`${conversationPath(conversationId)}/messages?${params}`, { signal }));
}

export async function sendMessage(conversationId: string, clientMessageId: string, body: string, signal?: AbortSignal) {
  const schema = z.object({ message: messageSchema, duplicate: z.boolean(), unread_count: z.number().int().nonnegative() });
  return parseResponse(schema, await chatRequest(`${conversationPath(conversationId)}/messages`, {
    method: 'POST', body: JSON.stringify({ client_message_id: clientMessageId, body }), signal,
  }));
}

export async function markRead(conversationId: string, signal?: AbortSignal) {
  const schema = z.object({ conversation_id: z.string().regex(/^match:[1-9]\d{0,17}$/), unread_count: z.number().int().nonnegative() });
  return parseResponse(schema, await chatRequest(`${conversationPath(conversationId)}/read`, { method: 'POST', body: '{}', signal }));
}

export type ChatSocketStatus = 'connecting' | 'connected' | 'disconnected' | 'forbidden';

export type ChatSocketConnection = {
  send: (clientMessageId: string, body: string) => boolean;
  markRead: (lastReadMessageId?: number) => boolean;
  reconnect: () => void;
  close: () => void;
};

export function connectChatSocket(
  matchId: number,
  onEvent: (event: ChatSocketEvent) => void,
  onStatus: (status: ChatSocketStatus) => void,
  onError: (error: ChatErrorEvent) => void,
): ChatSocketConnection {
  let socket: WebSocket | null = null;
  let closed = false;
  let authenticated = false;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retryCount = 0;
  let attempt = 0;
  const configured = new URL(chatBaseUrl());
  const protocol = configured.protocol === 'https:' ? 'wss:' : configured.protocol === 'http:' ? 'ws:' : null;
  if (!protocol || (window.location.protocol === 'https:' && protocol !== 'wss:')) {
    throw new ChatClientError(0, tr('the_chat_service_address_is_configured_insecurely'));
  }
  configured.protocol = protocol;
  configured.pathname = '/chat/ws';
  configured.search = '';
  configured.hash = '';

  const connect = async () => {
    if (closed) return;
    const currentAttempt = ++attempt;
    onStatus('connecting');
    try {
      const token = await refreshAccessToken();
      if (closed || currentAttempt !== attempt) return;
      const currentSocket = new WebSocket(configured.toString());
      socket = currentSocket;
      currentSocket.addEventListener('open', () => {
        if (closed || currentAttempt !== attempt) return;
        try { currentSocket.send(JSON.stringify({ type: 'authenticate', access_token: token, match_id: matchId })); }
        catch {
          onError({ type: 'error', code: 'unavailable' });
          currentSocket.close();
        }
      });
      currentSocket.addEventListener('message', (messageEvent) => {
        if (closed || currentAttempt !== attempt) return;
        try {
          const payload = parseSocketEvent(JSON.parse(String(messageEvent.data)));
          if (!payload) {
            onError({ type: 'error', code: 'invalid_response' });
            return;
          }
          if (payload.type === 'authenticated') {
            authenticated = true;
            retryCount = 0;
            onStatus('connected');
          } else if (payload.type === 'error') {
            onError(payload);
            if (payload.code === 'forbidden') {
              closed = true;
              onStatus('forbidden');
              currentSocket.close();
            }
          }
          onEvent(payload);
        } catch {
          onError({ type: 'error', code: 'invalid_response' });
        }
      });
      currentSocket.addEventListener('error', () => {
        if (!closed && currentAttempt === attempt) onError({ type: 'error', code: 'unavailable' });
      });
      currentSocket.addEventListener('close', () => {
        if (currentAttempt !== attempt) return;
        authenticated = false;
        if (closed) return;
        onStatus('disconnected');
        if (retryCount >= 5) return;
        const delay = Math.min(500 * 2 ** retryCount, 15000);
        retryCount += 1;
        retryTimer = setTimeout(() => void connect(), delay);
      });
    } catch (cause) {
      if (closed || currentAttempt !== attempt) return;
      onError({ type: 'error', code: cause instanceof AuthError && ['session_expired', 'session_changed'].includes(cause.code) ? 'session_expired' : 'unavailable' });
      onStatus('disconnected');
      if (retryCount >= 5) return;
      retryTimer = setTimeout(() => void connect(), Math.min(500 * 2 ** retryCount++, 15000));
    }
  };

  void connect();
  return {
    send: (clientMessageId, body) => {
      if (!authenticated || socket?.readyState !== WebSocket.OPEN) return false;
      try {
        socket.send(JSON.stringify({ type: 'send', client_message_id: clientMessageId, body }));
        return true;
      } catch { return false; }
    },
    markRead: (lastReadMessageId) => {
      if (!authenticated || socket?.readyState !== WebSocket.OPEN) return false;
      try {
        socket.send(JSON.stringify({ type: 'read', ...(lastReadMessageId ? { last_read_message_id: lastReadMessageId } : {}) }));
        return true;
      } catch { return false; }
    },
    reconnect: () => {
      closed = false;
      retryCount = 0;
      clearTimeout(retryTimer);
      attempt += 1;
      authenticated = false;
      const previous = socket;
      socket = null;
      previous?.close();
      void connect();
    },
    close: () => {
      closed = true;
      attempt += 1;
      clearTimeout(retryTimer);
      socket?.close();
    },
  };
}

function parseSocketEvent(value: unknown): ChatSocketEvent | null {
  if (!value || typeof value !== 'object') return null;
  const event = value as Record<string, unknown>;
  if (event.type === 'authenticated' && typeof event.conversation_id === 'string') {
    return { type: 'authenticated', conversation_id: event.conversation_id };
  }
  if (event.type === 'message' || event.type === 'message_ack') {
    const message = event.message as Partial<ChatMessage> | null;
    if (!message || typeof message !== 'object' || typeof message.id !== 'string' || typeof message.conversation_id !== 'string'
      || !Number.isSafeInteger(message.sender_user_id) || typeof message.client_message_id !== 'string'
      || typeof message.body !== 'string' || message.body.length > 4000 || typeof message.created_at !== 'string'
      || !Number.isFinite(Date.parse(message.created_at))) return null;
    if (event.type === 'message') return { type: 'message', message: message as ChatMessage };
    if (typeof event.client_message_id !== 'string' || typeof event.duplicate !== 'boolean') return null;
    return { type: 'message_ack', client_message_id: event.client_message_id, duplicate: event.duplicate, message: message as ChatMessage };
  }
  if (event.type === 'read' && Number.isSafeInteger(event.unread_count) && Number(event.unread_count) >= 0) {
    return { type: 'read', unread_count: Number(event.unread_count) };
  }
  if (event.type === 'error' && typeof event.code === 'string') {
    return {
      type: 'error', code: event.code,
      ...(Number.isSafeInteger(event.retry_after_seconds) && Number(event.retry_after_seconds) > 0
        ? { retry_after_seconds: Number(event.retry_after_seconds) } : {}),
    };
  }
  return null;
}
