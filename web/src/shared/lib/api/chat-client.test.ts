import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ getApiAccessToken: vi.fn(), refreshAccessToken: vi.fn() }));
vi.mock('../auth/api-auth-service', () => auth);

class FakeWebSocket extends EventTarget {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  readyState = FakeWebSocket.CONNECTING;
  sent: string[] = [];
  url: string;
  constructor(url: string) { super(); this.url = url; FakeWebSocket.instances.push(this); }
  static instances: FakeWebSocket[] = [];
  send(value: string) { this.sent.push(value); }
  open() { this.readyState = FakeWebSocket.OPEN; this.dispatchEvent(new Event('open')); }
  receive(value: unknown) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(value) })); }
  close() { this.readyState = FakeWebSocket.CLOSED; this.dispatchEvent(new Event('close')); }
}

describe('chat client', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    auth.getApiAccessToken.mockReturnValue('access-token');
    auth.refreshAccessToken.mockResolvedValue('fresh-access-token');
    FakeWebSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeWebSocket);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('calls the chat REST contract with bearer auth and bounded cursor pagination', async () => {
    const fetchMock = vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ messages: [], next_cursor: null, unread_count: 0 }), { status: 200 }));
    const { listMessages } = await import('./chat-client');
    await listMessages('match:42', 'cursor/value', 500);

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toContain('/chat/conversations/match%3A42/messages?limit=100&cursor=cursor%2Fvalue');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer access-token');
  });

  it('resolves an empty chat base URL from the origin root on nested routes', async () => {
    const fetchMock = vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ messages: [], next_cursor: null, unread_count: 0 }), { status: 200 }));
    vi.stubEnv('VITE_CHAT_API_URL', '');
    vi.resetModules();
    window.history.pushState({}, '', '/chat/42');

    try {
      const { listMessages } = await import('./chat-client');
      await listMessages('match:42');
      expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost/chat/conversations/match%3A42/messages?limit=50');
    } finally {
      window.history.replaceState({}, '', '/');
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it('refreshes a rejected bearer token once before retrying REST', async () => {
    const fetchMock = vi.mocked(fetch)
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(new Response('[]', { status: 200 }));
    auth.getApiAccessToken.mockReturnValue('expired-token');
    const { listConversations } = await import('./chat-client');
    await listConversations();

    expect(auth.refreshAccessToken).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer expired-token');
    expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('Authorization')).toBe('Bearer fresh-access-token');
  });

  it('maps forbidden responses to a safe chat error', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ error: 'forbidden' }), { status: 403 }));
    const { listConversations } = await import('./chat-client');
    await expect(listConversations()).rejects.toMatchObject({ status: 403, message: 'Нет доступа к этому чату.' });
  });

  it('uses the REST send and read endpoints with idempotency data', async () => {
    const fetchMock = vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: { id: '12', conversation_id: 'match:42', sender_user_id: 7, client_message_id: 'client-1', body: 'Hello', created_at: '2026-11-30T10:00:00.000Z' }, duplicate: false, unread_count: 0 }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ conversation_id: 'match:42', unread_count: 0 }), { status: 200 }));
    const { sendMessage, markRead } = await import('./chat-client');
    await sendMessage('match:42', 'client-1', 'Hello');
    await markRead('match:42');

    expect(fetchMock.mock.calls[0]?.[0]).toContain('/chat/conversations/match%3A42/messages');
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: 'POST', credentials: 'omit', redirect: 'error' });
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({ client_message_id: 'client-1', body: 'Hello' });
    expect(fetchMock.mock.calls[1]?.[0]).toContain('/chat/conversations/match%3A42/read');
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ method: 'POST', body: '{}' });
  });

  it('rejects malformed REST payloads instead of passing them to the UI', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify([{ id: 'match:42', match_id: '42' }]), { status: 200 }));
    const { listConversations } = await import('./chat-client');
    await expect(listConversations()).rejects.toMatchObject({ status: 0, message: 'Сервис чата вернул некорректный ответ.' });
  });

  it('authenticates the socket in its first JSON message and uses the documented event names', async () => {
    const { connectChatSocket } = await import('./chat-client');
    const connection = connectChatSocket(42, vi.fn(), vi.fn(), vi.fn());
    await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(1));
    const socket = FakeWebSocket.instances[0]!;
    expect(socket.url).toMatch(/\/chat\/ws$/);
    expect(socket.url).not.toContain('access-token');
    socket.open();
    expect(JSON.parse(socket.sent[0]!)).toEqual({ type: 'authenticate', access_token: 'fresh-access-token', match_id: 42 });
    socket.receive({ type: 'authenticated', conversation_id: 'match:42' });
    expect(connection.send('client-1', 'Hello')).toBe(true);
    expect(JSON.parse(socket.sent[1]!)).toEqual({ type: 'send', client_message_id: 'client-1', body: 'Hello' });
    expect(connection.markRead(12)).toBe(true);
    expect(JSON.parse(socket.sent[2]!)).toEqual({ type: 'read', last_read_message_id: 12 });
    connection.close();
  });

  it('reauthenticates after a reconnect with a fresh in-memory token', async () => {
    auth.refreshAccessToken.mockResolvedValueOnce('first-token').mockResolvedValueOnce('next-token');
    const { connectChatSocket } = await import('./chat-client');
    const connection = connectChatSocket(42, vi.fn(), vi.fn(), vi.fn());
    await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(1));
    const first = FakeWebSocket.instances[0]!;
    first.open();
    first.receive({ type: 'authenticated', conversation_id: 'match:42' });

    connection.reconnect();
    await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(2));
    const second = FakeWebSocket.instances[1]!;
    second.open();
    expect(JSON.parse(second.sent[0]!)).toEqual({ type: 'authenticate', access_token: 'next-token', match_id: 42 });
    connection.close();
  });

  it('rejects an invalid conversation ID before making a request', async () => {
    const { listMessages } = await import('./chat-client');
    await expect(listMessages('42/../other')).rejects.toMatchObject({ status: 404 });
    expect(fetch).not.toHaveBeenCalled();
  });
});
