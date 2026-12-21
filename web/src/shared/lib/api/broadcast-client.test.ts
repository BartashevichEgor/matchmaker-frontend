import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ getApiAccessToken: vi.fn(), refreshAccessToken: vi.fn() }));
vi.mock('../auth/api-auth-service', () => auth);

class Socket extends EventTarget {
  static instances: Socket[] = [];
  sent: string[] = [];
  constructor(public url: string) { super(); Socket.instances.push(this); }
  send(value: string) { this.sent.push(value); }
  open() { this.dispatchEvent(new Event('open')); }
  receive(value: unknown) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(value) })); }
  close() { this.dispatchEvent(new Event('close')); }
}

describe('broadcast client', () => {
  beforeEach(() => {
    Socket.instances = [];
    auth.getApiAccessToken.mockReturnValue('current-token');
    auth.refreshAccessToken.mockResolvedValue('new-token');
    vi.stubGlobal('WebSocket', Socket);
  });

  it('authenticates in the first frame and refreshes once after rejection', async () => {
    vi.useFakeTimers();
    try {
      const { connectBroadcastSocket } = await import('./broadcast-client');
      const events = vi.fn();
      const status = vi.fn();
      const connection = connectBroadcastSocket(events, status);
      const first = Socket.instances[0]!;
      expect(first.url).toMatch(/\/chat\/broadcast\/ws$/);
      expect(first.url).not.toContain('current-token');
      first.open();
      expect(JSON.parse(first.sent[0]!)).toEqual({ type: 'authenticate', access_token: 'current-token' });
      first.receive({ type: 'error', code: 'unauthorized' });
      await vi.advanceTimersByTimeAsync(1000);
      const second = Socket.instances[1]!;
      second.open();
      expect(JSON.parse(second.sent[0]!)).toEqual({ type: 'authenticate', access_token: 'new-token' });
      second.receive({ type: 'authenticated' });
      second.receive({ type: 'presence', online_count: 3 });
      expect(status).toHaveBeenCalledWith('connected');
      expect(events).toHaveBeenCalledWith({ type: 'presence', online_count: 3 });
      connection.close();
      await vi.advanceTimersByTimeAsync(20000);
      expect(Socket.instances).toHaveLength(2);
    } finally { vi.useRealTimers(); }
  });

  it('validates the send response and sends the documented request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: {
      id: 'm', sender_user_id: 1, sender_name: 'Alice', client_message_id: 'c',
      body: 'Hello', created_at: '2026-12-21T12:00:00Z', recipient_count: 2,
    } }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const { sendBroadcast } = await import('./broadcast-client');
    await expect(sendBroadcast('c', 'Hello')).resolves.toMatchObject({ recipient_count: 2 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toMatch(/\/chat\/broadcast\/messages$/);
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer current-token');
    expect(JSON.parse(init.body)).toEqual({ client_message_id: 'c', body: 'Hello' });
  });
});
