import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useOnlineBroadcast } from '../../app/providers/OnlineBroadcastProvider';
import { tr, useLocale } from '../../shared/i18n/index';
import { ChatClientError } from '../../shared/lib/api/chat-transport';

export function OnlineBroadcastPage() {
  const locale = useLocale();
  const broadcast = useOnlineBroadcast();
  const [error, setError] = useState<number | 'unknown' | null>(null);
  const feed = useRef<HTMLDivElement>(null);
  const lastId = broadcast?.messages[broadcast.messages.length - 1]?.id;

  useEffect(() => {
    if (feed.current) feed.current.scrollTop = feed.current.scrollHeight;
  }, [lastId]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!broadcast) return;
    setError(null);
    try { await broadcast.send(); }
    catch (cause) { setError(cause instanceof ChatClientError ? cause.status : 'unknown'); }
  };

  return (
    <section className="chat-page broadcast-page" aria-labelledby="online-broadcast-title">
      <Link className="button button-secondary broadcast-back" to="/chats">‹ {tr('back_to_chats')}</Link>
      <header className="chat-page__header">
        <div>
          <h1 id="online-broadcast-title">{tr('online_broadcast')}</h1>
          <p>{tr('broadcast_online_description')}</p>
        </div>
      </header>
      {broadcast?.status === 'connected' ? (
        <p className="broadcast-presence" role="status">{tr('broadcast_presence', { online: broadcast.onlineCount, recipients: Math.max(0, broadcast.onlineCount - 1) })}</p>
      ) : (
        <div className="broadcast-presence" role="status">
          {broadcast?.status === 'forbidden' ? tr('broadcast_verify_email') : broadcast?.status === 'unauthorized' ? tr('your_session_ended_please_log_in_again') : tr('broadcast_connecting')}
          {broadcast ? <button className="button button-secondary" type="button" onClick={broadcast.reconnect}>{tr('retry')}</button> : null}
        </div>
      )}
      <p className="broadcast-hint">{tr('broadcast_online_only')}</p>
      <div className="chat-page__messages" ref={feed} aria-live="polite" aria-relevant="additions">
        {broadcast?.messages.length ? broadcast.messages.map((message) => {
          const mine = message.sender_user_id === broadcast.userId;
          return (
            <article key={message.id} className={`chat-message${mine ? ' chat-message--mine' : ''}`}>
              <strong>{mine ? tr('you') : message.sender_name}</strong>
              <p>{message.body}</p>
              <time dateTime={message.created_at}>
                {new Date(message.created_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                {mine ? ` · ${tr('broadcast_delivered', { count: message.recipient_count })}` : ''}
              </time>
            </article>
          );
        }) : <p className="chat-page__empty">{tr('broadcast_empty')}</p>}
      </div>
      {error !== null ? <p className="chat-page__error" role="alert">{
        error === 409 ? tr('broadcast_no_recipients') : error === 429 ? tr('too_many_messages_please_try_again_later')
          : error === 401 ? tr('your_session_ended_please_log_in_again') : tr('could_not_complete_the_chat_request_please_try_again')
      }</p> : null}
      <form className="chat-page__form broadcast-form" onSubmit={(event) => void submit(event)}>
        <label className="visually-hidden" htmlFor="broadcast-draft">{tr('message')}</label>
        <textarea id="broadcast-draft" rows={2} maxLength={4000} value={broadcast?.draft ?? ''}
          disabled={!broadcast || broadcast.sending} placeholder={tr('broadcast_message_placeholder')}
          onChange={(event) => { broadcast?.setDraft(event.target.value); setError(null); }} />
        <button type="submit" disabled={!broadcast || broadcast.status !== 'connected' || broadcast.onlineCount < 2 || !broadcast.draft.trim() || broadcast.sending}>
          {broadcast?.sending ? tr('broadcast_sending') : tr('broadcast_send_online')}
        </button>
      </form>
      {broadcast?.status === 'connected' && broadcast.onlineCount < 2 ? <p className="broadcast-hint">{tr('broadcast_no_recipients')}</p> : null}
    </section>
  );
}
