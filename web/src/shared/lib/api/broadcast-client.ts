import { z } from 'zod';
import { getApiAccessToken, refreshAccessToken } from '../auth/api-auth-service';
import { AuthError } from '../auth/auth-types';
import { chatBaseUrl, ChatClientError, chatRequest } from './chat-transport';

const messageSchema = z.object({
  id: z.string().min(1), sender_user_id: z.number().int().positive(), sender_name: z.string().min(1),
  client_message_id: z.string().min(1).max(128), body: z.string().min(1).max(4000),
  created_at: z.string().refine((value) => Number.isFinite(Date.parse(value))),
  recipient_count: z.number().int().nonnegative(),
});
export type BroadcastMessage = z.infer<typeof messageSchema>;
const eventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('authenticated') }),
  z.object({ type: z.literal('presence'), online_count: z.number().int().nonnegative() }),
  z.object({ type: z.literal('broadcast_message'), message: messageSchema }),
  z.object({ type: z.literal('error'), code: z.string() }),
]);
export type BroadcastEvent = z.infer<typeof eventSchema>;
export type BroadcastStatus = 'connecting' | 'connected' | 'disconnected' | 'forbidden' | 'unauthorized';

export async function sendBroadcast(clientMessageId: string, body: string): Promise<BroadcastMessage> {
  const result = await chatRequest('/chat/broadcast/messages', {
    method: 'POST', body: JSON.stringify({ client_message_id: clientMessageId, body }),
  });
  const parsed = z.object({ message: messageSchema }).safeParse(result);
  if (!parsed.success) throw new ChatClientError(0, 'Invalid broadcast response');
  return parsed.data.message;
}

export function connectBroadcastSocket(
  onEvent: (event: BroadcastEvent) => void,
  onStatus: (status: BroadcastStatus) => void,
) {
  const url = new URL(chatBaseUrl() + '/chat/broadcast/ws');
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  let socket: WebSocket | null = null;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let generation = 0;
  let retries = 0;
  let refresh = false;

  const schedule = () => {
    if (closed) return;
    onStatus('disconnected');
    timer = setTimeout(() => void connect(), Math.min(1000 * 2 ** retries++, 10000));
    retries = Math.min(retries, 4);
  };
  const connect = async () => {
    const current = ++generation;
    if (closed) return;
    onStatus('connecting');
    try {
      const token = refresh ? await refreshAccessToken() : getApiAccessToken() ?? await refreshAccessToken();
      if (closed || current !== generation) return;
      const ws = new WebSocket(url.toString());
      socket = ws;
      ws.addEventListener('open', () => {
        if (!closed && current === generation) ws.send(JSON.stringify({ type: 'authenticate', access_token: token }));
      });
      ws.addEventListener('message', (event) => {
        if (closed || current !== generation) return;
        try {
          const parsed = eventSchema.safeParse(JSON.parse(String(event.data)));
          if (!parsed.success) { ws.close(); return; }
          const data = parsed.data;
          if (data.type === 'authenticated') {
            retries = 0;
            refresh = false;
            onStatus('connected');
          } else if (data.type === 'error') {
            if (data.code === 'forbidden' || (data.code === 'unauthorized' && refresh)) {
              closed = true;
              onStatus(data.code === 'forbidden' ? 'forbidden' : 'unauthorized');
            } else if (data.code === 'unauthorized') refresh = true;
            ws.close();
          }
          onEvent(data);
        } catch { ws.close(); }
      });
      ws.addEventListener('error', () => ws.close());
      ws.addEventListener('close', () => { if (!closed && current === generation) schedule(); });
    } catch (error) {
      if (closed || current !== generation) return;
      if (error instanceof AuthError && ['session_expired', 'session_changed'].includes(error.code)) {
        closed = true;
        onStatus('unauthorized');
      } else schedule();
    }
  };
  void connect();
  return {
    close() {
      closed = true;
      generation += 1;
      clearTimeout(timer);
      socket?.close();
    },
  };
}
