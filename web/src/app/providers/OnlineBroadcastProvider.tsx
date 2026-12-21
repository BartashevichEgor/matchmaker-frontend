import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  connectBroadcastSocket, sendBroadcast, type BroadcastMessage, type BroadcastStatus,
} from '../../shared/lib/api/broadcast-client';
import { createBroadcastId } from '../../shared/lib/api/broadcast-id';

type OnlineBroadcast = {
  userId: number;
  messages: BroadcastMessage[];
  status: BroadcastStatus;
  onlineCount: number;
  draft: string;
  setDraft: (value: string) => void;
  sending: boolean;
  send: () => Promise<BroadcastMessage>;
  reconnect: () => void;
};

const BroadcastContext = createContext<OnlineBroadcast | null>(null);

export function mergeBroadcastMessage(current: BroadcastMessage[], incoming: BroadcastMessage) {
  return [...current.filter((message) => message.id !== incoming.id), incoming]
    .sort((left, right) => left.created_at.localeCompare(right.created_at) || left.id.localeCompare(right.id))
    .slice(-200);
}

export function OnlineBroadcastProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const numericId = Number(userId);
  const validId = Number.isSafeInteger(numericId) && numericId > 0;
  const [messages, setMessages] = useState<BroadcastMessage[]>([]);
  const [status, setStatus] = useState<BroadcastStatus>('connecting');
  const [onlineCount, setOnlineCount] = useState(0);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [revision, setRevision] = useState(0);
  const pending = useRef<{ id: string; body: string } | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!validId) return;
    let connection: ReturnType<typeof connectBroadcastSocket> | null = null;
    let active = true;
    const stop = () => {
      connection?.close();
      connection = null;
      setStatus('disconnected');
      setOnlineCount(0);
    };
    const start = () => {
      if (!active || connection || document.visibilityState === 'hidden') return;
      try {
        connection = connectBroadcastSocket((event) => {
          if (!active) return;
          if (event.type === 'presence') setOnlineCount(event.online_count);
          if (event.type === 'broadcast_message') setMessages((current) => mergeBroadcastMessage(current, event.message));
        }, (next) => {
          if (!active) return;
          setStatus(next);
          if (next !== 'connected') setOnlineCount(0);
        });
      } catch {
        setStatus('disconnected');
      }
    };
    const visibility = () => { if (document.visibilityState === 'hidden') stop(); else start(); };
    const pageHide = () => stop();
    const pageShow = () => start();
    start();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pageHide);
    window.addEventListener('pageshow', pageShow);
    return () => {
      active = false;
      connection?.close();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pageHide);
      window.removeEventListener('pageshow', pageShow);
    };
  }, [validId, userId, revision]);

  const send = useCallback(async () => {
    const body = draft.trim();
    if (!body || status !== 'connected' || onlineCount < 2 || inFlight.current) throw new Error('Broadcast unavailable');
    const request = pending.current?.body === body ? pending.current : { id: createBroadcastId(), body };
    pending.current = request;
    inFlight.current = true;
    setSending(true);
    try {
      const message = await sendBroadcast(request.id, request.body);
      setMessages((current) => mergeBroadcastMessage(current, message));
      pending.current = null;
      setDraft((current) => current.trim() === body ? '' : current);
      return message;
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }, [draft, status, onlineCount]);

  if (!validId) return <BroadcastContext.Provider value={null}>{children}</BroadcastContext.Provider>;
  return (
    <BroadcastContext.Provider value={{
      userId: numericId, messages, status, onlineCount, draft, setDraft, sending, send,
      reconnect: () => setRevision((value) => value + 1),
    }}>
      {children}
    </BroadcastContext.Provider>
  );
}

export function useOnlineBroadcast() {
  return useContext(BroadcastContext);
}
