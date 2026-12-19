import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChatClientError, listConversations, type ChatConversation } from '../../shared/lib/api/chat-client';

export function ChatsPage() {
  const navigate = useNavigate();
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
          <p className="section-badge">Переписка</p>
          <h1 id="chats-title">Чаты</h1>
          <p>Обсуждения по вашим мэтчам и проектам.</p>
        </div>
        {state === 'ready' && conversations.length > 0 ? (
          <label className="chats-page__search">
            <span className="visually-hidden">Поиск по чатам</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти чат" />
          </label>
        ) : null}
      </header>

      {state === 'loading' ? <p role="status">Загружаем чаты…</p> : null}
      {state === 'error' ? (
        <div className="chats-page__state" role="alert">
          <p>Не удалось загрузить чаты. Проверьте подключение и попробуйте ещё раз.</p>
          <button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button>
        </div>
      ) : null}
      {state === 'ready' && conversations.length === 0 ? (
        <div className="chats-page__state">
          <h2>Пока нет чатов</h2>
          <p>Когда появится мэтч, здесь можно будет продолжить знакомство.</p>
          <Link className="button button-primary" to="/feed">Перейти в каталог</Link>
        </div>
      ) : null}
      {state === 'ready' && conversations.length > 0 && filteredConversations.length === 0 ? (
        <p className="chats-page__state" role="status">Чатов по запросу «{query.trim()}» не найдено.</p>
      ) : null}
      {state === 'ready' && filteredConversations.length > 0 ? (
        <ul className="chats-list" aria-label="Список чатов">
          {filteredConversations.map((item) => (
            <li key={item.id}>
              <Link className="chat-preview" to={`/chat/${item.match_id}`}>
                <span className="chat-preview__avatar" aria-hidden="true">{item.candidate.display_name.trim().charAt(0).toLocaleUpperCase() || '?'}</span>
                <span className="chat-preview__content">
                  <span className="chat-preview__title">{item.project.title}</span>
                  <span className="chat-preview__person">{item.candidate.display_name}{item.candidate.headline ? ` · ${item.candidate.headline}` : ''}</span>
                  <span className="chat-preview__message">{item.last_message?.body ?? 'Чат создан. Напишите первое сообщение.'}</span>
                </span>
                <span className="chat-preview__meta">
                  {item.last_message ? <time dateTime={item.last_message.created_at}>{new Date(item.last_message.created_at).toLocaleDateString()}</time> : null}
                  {item.unread_count > 0 ? <span className="chat-preview__unread" aria-label={`${item.unread_count} непрочитанных`}>{item.unread_count}</span> : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
