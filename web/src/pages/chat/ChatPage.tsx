import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChatClientError,
  connectChatSocket,
  listConversations,
  listMessages,
  markRead,
  type ChatConversation,
  type ChatMessage,
  type ChatSocketConnection,
  type ChatSocketEvent,
  type ChatSocketStatus,
} from '../../shared/lib/api/chat-client';

type DisplayMessage = ChatMessage & { delivery?: 'pending' };

function mergeMessage(messages: DisplayMessage[], message: ChatMessage): DisplayMessage[] {
  const index = messages.findIndex((current) => current.id === message.id || current.client_message_id === message.client_message_id);
  if (index < 0) return [...messages, message];
  const next = [...messages];
  next[index] = message;
  return next.sort((left, right) => {
    const byTime = left.created_at.localeCompare(right.created_at);
    const leftId = Number(left.id);
    const rightId = Number(right.id);
    return byTime || (Number.isSafeInteger(leftId) && Number.isSafeInteger(rightId) ? leftId - rightId : left.id.localeCompare(right.id));
  });
}

export function ChatPage() {
  const { matchId = '' } = useParams();
  const navigate = useNavigate();
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'forbidden' | 'error'>('loading');
  const [status, setStatus] = useState<ChatSocketStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [retry, setRetry] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const connection = useRef<ChatSocketConnection | null>(null);
  const conversationRef = useRef<ChatConversation | null>(null);
  const pending = useRef(new Map<string, string>());

  const handleSocketEvent = useCallback((event: ChatSocketEvent) => {
    if (event.type === 'message' || event.type === 'message_ack') {
      setMessages((current) => mergeMessage(current, event.message));
      pending.current.delete(event.message.client_message_id);
      const currentConversation = conversationRef.current;
      if (currentConversation && document.visibilityState === 'visible') {
        const id = Number(event.message.id);
        const readSent = connection.current?.markRead(Number.isSafeInteger(id) ? id : undefined);
        if (!readSent) void markRead(currentConversation.id).then((result) => setUnreadCount(result.unread_count)).catch((reason) => {
          if (reason instanceof ChatClientError && reason.status === 401) navigate('/login', { replace: true });
        });
      } else if (currentConversation) {
        void listMessages(currentConversation.id, undefined, 1).then((page) => setUnreadCount(page.unread_count)).catch(() => undefined);
      }
    } else if (event.type === 'read') {
      setUnreadCount(event.unread_count);
    } else if (event.type === 'error') {
      if (event.code === 'forbidden') {
        setState('forbidden');
        setStatus('forbidden');
        setError('Нет доступа к этому чату.');
      } else if (event.code === 'rate_limited') {
        setError(`Слишком много сообщений. Повторите через ${event.retry_after_seconds ?? 60} сек.`);
      } else {
        setError('Соединение прервано. Переподключаемся…');
      }
    }
  }, [navigate]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let nextConnection: ChatSocketConnection | null = null;
    setState('loading');
    setError(null);
    setStatus('connecting');
    setConversation(null);
    conversationRef.current = null;
    setMessages([]);
    setCursor(null);
    pending.current.clear();
    connection.current?.close();
    connection.current = null;

    const numericMatchId = /^\d{1,18}$/.test(matchId) ? Number(matchId) : NaN;
    if (!Number.isSafeInteger(numericMatchId) || numericMatchId <= 0) {
      setState('forbidden');
      setError('Нет доступа к этому чату.');
      return () => controller.abort();
    }

    void (async () => {
      try {
        const conversations = await listConversations(controller.signal);
        const authorizedConversation = conversations.find((item) => item.match_id === numericMatchId);
        if (!authorizedConversation) {
          if (active) {
            setState('forbidden');
            setError('Нет доступа к этому чату.');
          }
          return;
        }
        const page = await listMessages(authorizedConversation.id, undefined, 50, controller.signal);
        if (!active) return;
        setConversation(authorizedConversation);
        conversationRef.current = authorizedConversation;
        setMessages(page.messages);
        setCursor(page.next_cursor);
        setUnreadCount(page.unread_count);
        setState('ready');
        try {
          const read = await markRead(authorizedConversation.id, controller.signal);
          if (active) setUnreadCount(read.unread_count);
        } catch (reason) {
          if (reason instanceof ChatClientError && reason.status === 401) {
            navigate('/login', { replace: true });
            return;
          }
          if (reason instanceof ChatClientError && [403, 404].includes(reason.status)) {
            setState('forbidden');
            setError('Нет доступа к этому чату.');
            return;
          }
          if (reason instanceof ChatClientError) setError(reason.message);
        }
        if (!active) return;
        nextConnection = connectChatSocket(numericMatchId, handleSocketEvent, (nextStatus) => {
          setStatus(nextStatus);
          if (nextStatus === 'connected') setError(null);
          if (nextStatus === 'connected') {
            if (document.visibilityState === 'visible' && !connection.current?.markRead()) {
              const currentConversation = conversationRef.current;
              if (currentConversation) void markRead(currentConversation.id).then((result) => setUnreadCount(result.unread_count)).catch(() => undefined);
            }
            for (const [clientMessageId, body] of pending.current) connection.current?.send(clientMessageId, body);
          }
          if (nextStatus === 'forbidden') setState('forbidden');
        }, (socketError) => {
          if (socketError.code === 'session_expired') navigate('/login', { replace: true });
          else if (socketError.code === 'unauthorized') setError('Сессия обновляется, переподключаем чат…');
          else if (socketError.code === 'rate_limited') setError(`Слишком много сообщений. Повторите через ${socketError.retry_after_seconds ?? 60} сек.`);
          else setError('Соединение прервано. Переподключаемся…');
        });
        connection.current = nextConnection;
        if (document.visibilityState === 'visible') nextConnection.markRead();
      } catch (reason) {
        if (!active || controller.signal.aborted) return;
        if (reason instanceof ChatClientError && reason.status === 401) {
          navigate('/login', { replace: true });
          return;
        }
        if (reason instanceof ChatClientError && [403, 404].includes(reason.status)) {
          setState('forbidden');
          setError('Нет доступа к этому чату.');
          return;
        }
        setState('error');
        setError(reason instanceof ChatClientError ? reason.message : 'Не удалось открыть чат.');
      }
    })();

    return () => {
      active = false;
      controller.abort();
      nextConnection?.close();
    };
  }, [handleSocketEvent, matchId, navigate, retry]);

  useEffect(() => {
    if (!conversation) return;
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      if (!connection.current?.markRead()) void markRead(conversation.id).then((result) => setUnreadCount(result.unread_count)).catch((reason) => {
        if (reason instanceof ChatClientError && reason.status === 401) navigate('/login', { replace: true });
      });
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [conversation, navigate]);

  const loadOlder = async () => {
    if (!conversation || !cursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await listMessages(conversation.id, cursor);
      setMessages((current) => page.messages.reduce(mergeMessage, current));
      setCursor(page.next_cursor);
    } catch (reason) {
      if (reason instanceof ChatClientError && reason.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      setError(reason instanceof ChatClientError ? reason.message : 'Не удалось загрузить историю.');
    } finally {
      setLoadingOlder(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !connection.current || !conversation) return;
    const clientMessageId = crypto.randomUUID();
    if (!connection.current.send(clientMessageId, body)) {
      setError('Чат подключается. Сообщение не отправлено, попробуйте ещё раз.');
      return;
    }
    const pendingMessage: DisplayMessage = {
      id: `pending:${clientMessageId}`, conversation_id: conversation.id,
      sender_user_id: -1, client_message_id: clientMessageId, body, created_at: new Date().toISOString(), delivery: 'pending',
    };
    pending.current.set(clientMessageId, body);
    setMessages((current) => mergeMessage(current, pendingMessage));
    setDraft('');
    setError(null);
  };

  if (state === 'loading') return <section className="chat-page" aria-labelledby="chat-title"><h1 id="chat-title">Чат мэтча #{matchId}</h1><p role="status">Загружаем чат…</p></section>;
  if (state === 'forbidden') return <section className="chat-page" aria-labelledby="chat-title"><h1 id="chat-title">Чат недоступен</h1><p role="alert">{error}</p><Link className="button button-secondary" to="/matches">К списку мэтчей</Link></section>;
  if (state === 'error') return <section className="chat-page" aria-labelledby="chat-title"><h1 id="chat-title">Чат мэтча #{matchId}</h1><p role="alert">{error}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button></section>;

  return (
    <section className="chat-page" aria-label="Чат мэтча">
      <div className="chat-page__header">
        <div>
          <p className="section-badge">Групповой чат</p>
          <h1>Чат: {conversation?.project.title ?? `мэтч #${matchId}`}</h1>
        </div>
        <div>
          <span className={`chat-page__status ${status === 'connected' ? 'chat-page__status--online' : ''}`} role="status">
            {status === 'connected' ? 'Подключено' : status === 'connecting' ? 'Подключение…' : 'Нет соединения'}
          </span>
          {status === 'disconnected' ? <button className="button button-secondary" type="button" onClick={() => connection.current?.reconnect()}>Переподключить</button> : null}
        </div>
      </div>
      {error ? <p className="chat-page__error" role="alert">{error}</p> : null}
      <p className="chat-page__unread" aria-live="polite">Непрочитанных: {unreadCount}</p>
      {cursor ? <button className="button button-secondary" type="button" disabled={loadingOlder} onClick={() => void loadOlder()}>{loadingOlder ? 'Загрузка…' : 'Загрузить предыдущие сообщения'}</button> : null}
      <div className="chat-page__messages" aria-live="polite" aria-relevant="additions text">
        {messages.length ? messages.map((message) => (
          <article className="chat-message" key={message.id}>
            <p>{message.body}</p>
            <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
            {message.delivery === 'pending' ? <><span>Ожидает подтверждения</span><button type="button" disabled={status !== 'connected'} onClick={() => connection.current?.send(message.client_message_id, message.body)}>Повторить отправку</button></> : null}
          </article>
        )) : <p className="chat-page__empty">Сообщений пока нет. Напишите первое сообщение команде.</p>}
      </div>
      <form className="chat-page__form" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="chat-message">Сообщение</label>
        <input id="chat-message" value={draft} maxLength={4000} onChange={(event) => setDraft(event.target.value)} placeholder="Напишите сообщение" />
        <button type="submit" disabled={!draft.trim() || status !== 'connected'}>Отправить</button>
      </form>
    </section>
  );
}
