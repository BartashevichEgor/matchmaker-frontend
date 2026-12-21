import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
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
  const locale = useLocale();
  const { user } = useAuth();
  const currentUserId = Number(user?.id);
  const hasCurrentUserId = Number.isSafeInteger(currentUserId) && currentUserId > 0;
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
        if (!readSent) void markRead(currentConversation.id).catch((reason) => {
          if (reason instanceof ChatClientError && reason.status === 401) navigate('/login', { replace: true });
        });
      }
    } else if (event.type === 'error') {
      if (event.code === 'forbidden') {
        setState('forbidden');
        setStatus('forbidden');
        setError(tr('you_do_not_have_access_to_this_chat'));
      } else if (event.code === 'rate_limited') {
        setError(tr('too_many_messages_try_again_in_seconds', { v0: (event.retry_after_seconds ?? 60) }));
      } else {
        setError(tr('connection_lost_reconnecting'));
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
      setError(tr('you_do_not_have_access_to_this_chat'));
      return () => controller.abort();
    }

    void (async () => {
      try {
        const conversations = await listConversations(controller.signal);
        const authorizedConversation = conversations.find((item) => item.match_id === numericMatchId);
        if (!authorizedConversation) {
          if (active) {
            setState('forbidden');
            setError(tr('you_do_not_have_access_to_this_chat'));
          }
          return;
        }
        const page = await listMessages(authorizedConversation.id, undefined, 50, controller.signal);
        if (!active) return;
        setConversation(authorizedConversation);
        conversationRef.current = authorizedConversation;
        setMessages(page.messages);
        setCursor(page.next_cursor);
        setState('ready');
        try {
          await markRead(authorizedConversation.id, controller.signal);
        } catch (reason) {
          if (reason instanceof ChatClientError && reason.status === 401) {
            navigate('/login', { replace: true });
            return;
          }
          if (reason instanceof ChatClientError && [403, 404].includes(reason.status)) {
            setState('forbidden');
            setError(tr('you_do_not_have_access_to_this_chat'));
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
              if (currentConversation) void markRead(currentConversation.id).catch(() => undefined);
            }
            for (const [clientMessageId, body] of pending.current) connection.current?.send(clientMessageId, body);
          }
          if (nextStatus === 'forbidden') setState('forbidden');
        }, (socketError) => {
          if (socketError.code === 'session_expired') navigate('/login', { replace: true });
          else if (socketError.code === 'unauthorized') setError(tr('refreshing_your_session_and_reconnecting_chat'));
          else if (socketError.code === 'rate_limited') setError(tr('too_many_messages_try_again_in_seconds', { v0: (socketError.retry_after_seconds ?? 60) }));
          else setError(tr('connection_lost_reconnecting'));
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
          setError(tr('you_do_not_have_access_to_this_chat'));
          return;
        }
        setState('error');
        setError(reason instanceof ChatClientError ? reason.message : tr('could_not_open_the_chat'));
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
      if (!connection.current?.markRead()) void markRead(conversation.id).catch((reason) => {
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
      setError(reason instanceof ChatClientError ? reason.message : tr('could_not_load_the_history'));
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
      setError(tr('chat_is_connecting_your_message_was_not_sent_please_try_again'));
      return;
    }
    const pendingMessage: DisplayMessage = {
      id: `pending:${clientMessageId}`, conversation_id: conversation.id,
      sender_user_id: hasCurrentUserId ? currentUserId : -1, client_message_id: clientMessageId, body, created_at: new Date().toISOString(), delivery: 'pending',
    };
    pending.current.set(clientMessageId, body);
    setMessages((current) => mergeMessage(current, pendingMessage));
    setDraft('');
    setError(null);
  };

  if (state === 'loading') return <section className="chat-page" aria-labelledby="chat-title"><h1 id="chat-title">{tr('match_chat')}{matchId}</h1><p role="status">{tr('loading_chat')}</p></section>;
  if (state === 'forbidden') return <section className="chat-page" aria-labelledby="chat-title"><h1 id="chat-title">{tr('chat_unavailable')}</h1><p role="alert">{localizeMessage(error)}</p><Link className="button button-secondary" to="/matches">{tr('back_to_matches')}</Link></section>;
  if (state === 'error') return <section className="chat-page" aria-labelledby="chat-title"><h1 id="chat-title">{tr('match_chat')}{matchId}</h1><p role="alert">{localizeMessage(error)}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>{tr('retry')}</button></section>;

  return (
    <section className="chat-page" aria-label={tr('match_chat_label')}>
      <div className="chat-page__header">
        <div>
          <h1>{tr('chat')} {conversation?.project.title ?? tr('match', { v0: matchId })}</h1>
        </div>
        <div>
          {status !== 'connected' ? <span className="chat-page__status" role="status">{status === 'connecting' ? tr('connecting') : tr('disconnected')}</span> : null}
          {status === 'disconnected' ? <button className="button button-secondary" type="button" onClick={() => connection.current?.reconnect()}>{tr('reconnect')}</button> : null}
        </div>
      </div>
      {error ? <p className="chat-page__error" role="alert">{localizeMessage(error)}</p> : null}
      {cursor ? <button className="button button-secondary" type="button" disabled={loadingOlder} onClick={() => void loadOlder()}>{loadingOlder ? tr('loading') : tr('load_earlier_messages')}</button> : null}
      <div className="chat-page__messages" aria-live="polite" aria-relevant="additions text">
        {messages.length ? messages.map((message) => (
          <article className={`chat-message${hasCurrentUserId && message.sender_user_id === currentUserId ? ' chat-message--mine' : ''}`} key={message.id}>
            <p>{message.body}</p>
            <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</time>
            {message.delivery === 'pending' ? <><span>{tr('awaiting_confirmation')}</span><button type="button" disabled={status !== 'connected'} onClick={() => connection.current?.send(message.client_message_id, message.body)}>{tr('retry_sending')}</button></> : null}
          </article>
        )) : <p className="chat-page__empty">{tr('no_messages_yet_write_the_first_message_to_the_team')}</p>}
      </div>
      <form className="chat-page__form" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="chat-message">{tr('message')}</label>
        <input id="chat-message" value={draft} maxLength={4000} onChange={(event) => setDraft(event.target.value)} placeholder={tr('write_a_message')} />
        <button type="submit" disabled={!draft.trim() || status !== 'connected'}>{tr('send')}</button>
      </form>
    </section>
  );
}
