import { tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChatClientError, listConversations, type ChatConversation } from '../../shared/lib/api/chat-client';
import { useOnlineBroadcast } from '../../app/providers/OnlineBroadcastProvider';

export function ChatsPage() {
  const locale = useLocale();
  const navigate = useNavigate();
  const broadcast = useOnlineBroadcast();
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [query, setQuery] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    listConversations(controller.signal).then((items) => {
      if (controller.signal.aborted) return;
      setConversations(items);
      setState('ready');
    }).catch((reason: unknown) => {
      if (controller.signal.aborted) return;
      if (reason instanceof ChatClientError && reason.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      setState('error');
    });
    return () => controller.abort();
  }, [navigate, retry]);

  const filteredConversations = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return conversations;
    return conversations.filter((item) => [item.project.title, item.candidate.display_name, item.candidate.headline ?? '', item.last_message?.body ?? '']
      .some((value) => value.toLocaleLowerCase().includes(term)));
  }, [conversations, query]);

  return (
    <section className="chats-page" aria-labelledby="chats-title">
      <header className="chats-page__header">
        <div>
          <h1 id="chats-title">{tr('chats')}</h1>
          <p>{tr('discussions_about_your_matches_and_projects')}</p>
        </div>
        {state === 'ready' && conversations.length > 0 ? (
          <label className="chats-page__search">
            <span className="visually-hidden">{tr('search_chats')}</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={tr('find_a_chat')} />
          </label>
        ) : null}
      </header>

      {broadcast ? (
        <div className="broadcast-actions">
          <Link className="button button-primary" to="/chats/broadcast">{tr('online_broadcast')}</Link>
          {conversations.some((item) => item.project.owner_id === broadcast.userId) ? (
            <Link className="button button-secondary" to="/chats/broadcast/participants">{tr('project_broadcast')}</Link>
          ) : null}
        </div>
      ) : null}

      {state === 'loading' ? <p role="status">{tr('loading_chats')}</p> : null}
      {state === 'error' ? (
        <div className="chats-page__state" role="alert">
          <p>{tr('could_not_load_chats_check_your_connection_and_try_again')}</p>
          <button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>{tr('retry')}</button>
        </div>
      ) : null}
      {state === 'ready' && conversations.length === 0 ? (
        <div className="chats-page__state">
          <h2>{tr('no_chats_yet')}</h2>
          <p>{tr('once_you_have_a_match_you_can_get_to_know_each_other_here')}</p>
          <Link className="button button-primary" to="/feed">{tr('go_to_catalog')}</Link>
        </div>
      ) : null}
      {state === 'ready' && conversations.length > 0 && filteredConversations.length === 0 ? (
        <p className="chats-page__state" role="status">{tr('no_chats_for_query', { query: query.trim() })}</p>
      ) : null}
      {state === 'ready' && filteredConversations.length > 0 ? (
        <ul className="chats-list" aria-label={tr('chat_list')}>
          {filteredConversations.map((item) => (
            <li key={item.id}>
              <Link className="chat-preview" to={`/chat/${item.match_id}`}>
                <span className="chat-preview__avatar" aria-hidden="true">{item.candidate.display_name.trim().charAt(0).toLocaleUpperCase() || '?'}</span>
                <span className="chat-preview__content">
                  <span className="chat-preview__title">{item.project.title}</span>
                  <span className="chat-preview__person">{item.candidate.display_name}{item.candidate.headline ? ` · ${item.candidate.headline}` : ''}</span>
                  <span className="chat-preview__message">{item.last_message?.body ?? tr('chat_created_write_the_first_message')}</span>
                </span>
                <span className="chat-preview__meta">
                  {item.last_message ? <time dateTime={item.last_message.created_at}>{new Date(item.last_message.created_at).toLocaleDateString(locale)}</time> : null}
                  {item.unread_count > 0 ? <span className="chat-preview__unread" aria-label={tr('unread_count', { count: item.unread_count })}>{item.unread_count}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
