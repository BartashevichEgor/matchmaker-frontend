import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import {
  getNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  NOTIFICATIONS_UPDATED_EVENT,
  type NotificationRead,
} from '../../shared/lib/api/matching-api';

const PAGE_SIZE = 20;

export function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<NotificationRead[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [markAllBusy, setMarkAllBusy] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    setError('');
    getNotifications(offset, PAGE_SIZE, controller.signal).then((page) => {
      setNotifications(page);
      setHasMore(page.length === PAGE_SIZE);
      setState('ready');
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        if (reason instanceof ApiClientError && reason.status === 401) {
          navigate('/login', { replace: true });
          return;
        }
        setError(reason instanceof ApiClientError ? reason.message : 'Не удалось загрузить уведомления.');
        setState('error');
      }
    });
    return () => controller.abort();
  }, [navigate, offset, retry]);

  useEffect(() => {
    const controller = new AbortController();
    getUnreadCount(controller.signal).then(({ unread_count }) => {
      if (Number.isFinite(unread_count) && unread_count >= 0) setUnreadCount(unread_count);
    }).catch(() => {
      if (!controller.signal.aborted) setUnreadCount(0);
    });
    return () => controller.abort();
  }, [retry]);

  const markRead = async (notification: NotificationRead) => {
    setBusyId(notification.id);
    setActionError('');
    try {
      const updated = await markNotificationRead(notification.id);
      setNotifications((current) => current.map((item) => item.id === updated.id ? updated : item));
      if (notification.read_at === null) setUnreadCount((count) => Math.max(0, count - 1));
      window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
    } catch (reason) {
      if (reason instanceof ApiClientError && reason.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      setActionError(reason instanceof ApiClientError ? reason.message : 'Не удалось отметить уведомление прочитанным.');
    } finally {
      setBusyId(null);
    }
  };

  const markAllRead = async () => {
    setMarkAllBusy(true);
    setActionError('');
    try {
      await markAllNotificationsRead();
      setNotifications((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? new Date().toISOString() })));
      setUnreadCount(0);
      window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
    } catch (reason) {
      if (reason instanceof ApiClientError && reason.status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      setActionError(reason instanceof ApiClientError ? reason.message : 'Не удалось отметить уведомления прочитанными.');
    } finally {
      setMarkAllBusy(false);
    }
  };

  const hasUnread = unreadCount > 0;
  return <section className="notifications-page" aria-labelledby="notifications-title">
    <div className="page-heading-row"><h1 id="notifications-title">Уведомления</h1>
      {hasUnread ? <button className="button button-secondary" type="button" disabled={markAllBusy || busyId !== null} onClick={() => void markAllRead()}>{markAllBusy ? 'Отмечаем…' : 'Прочитать все'}</button> : null}
    </div>
    {actionError ? <p role="alert">{actionError}</p> : null}
    {state === 'loading' ? <p role="status">Загружаем уведомления…</p> : null}
    {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button></div> : null}
    {state === 'ready' && notifications.length === 0 && offset === 0 ? <p>Новых уведомлений пока нет.</p> : null}
    <ul className="notification-list">
      {notifications.map((notification) => <li className={`notification-card${notification.read_at ? '' : ' notification-card--unread'}`} key={notification.id}>
        <div>
          <h2>{notification.type === 'match_created' ? 'У вас новый мэтч' : 'Новый участник проекта'}</h2>
          {notification.type === 'match_created' ? <p>{String(notification.payload.project_title ?? 'Появилась взаимная симпатия.')}</p> : <p>{String(notification.payload.project_title ?? 'Кандидат присоединился к проекту.')}</p>}
          <time dateTime={notification.created_at}>{new Date(notification.created_at).toLocaleString()}</time>
        </div>
        <div className="notification-card__actions">
          {notification.type === 'match_created' && typeof notification.payload.match_id === 'number' ? <Link className="button button-primary" to={`/chat/${notification.payload.match_id}`}>Открыть чат</Link> : notification.type === 'project_joined' ? <Link className="button button-primary" to="/projects">Мой проект</Link> : null}
          {!notification.read_at ? <button className="button button-secondary" type="button" disabled={busyId !== null || markAllBusy} onClick={() => void markRead(notification)}>{busyId === notification.id ? 'Отмечаем…' : 'Прочитано'}</button> : <span>Прочитано</span>}
        </div>
      </li>)}
    </ul>
    {state === 'ready' && offset > 0 ? <button className="button button-secondary" type="button" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Назад</button> : null}
    {state === 'ready' && hasMore ? <button className="button button-primary" type="button" onClick={() => setOffset(offset + PAGE_SIZE)}>Ещё</button> : null}
  </section>;
}
