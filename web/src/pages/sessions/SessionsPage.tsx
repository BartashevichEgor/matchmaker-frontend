import { useEffect, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import type { WebSession } from '../../shared/lib/auth/auth-types';

function formatDate(value: string | number | null): string {
  if (value === null) return 'Пока не использовалась';
  const date = new Date(typeof value === 'number' ? value * 1000 : value);
  return Number.isNaN(date.getTime()) ? 'Дата неизвестна' : date.toLocaleString('ru-RU');
}

export function SessionsPage() {
  const { getSessions, revokeSession, logoutAll } = useAuth();
  const [sessions, setSessions] = useState<WebSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getSessions().then((items) => {
      if (active) setSessions(items);
    }).catch(() => {
      if (active) setError('Не удалось загрузить список сессий. Попробуйте обновить страницу.');
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    return () => { active = false; };
  }, [getSessions]);

  const handleRevoke = async (session: WebSession) => {
    setBusyId(session.id);
    setError(null);
    setNotice(null);
    try {
      await revokeSession(session.id);
      setSessions(await getSessions());
      setNotice('Сессия завершена. Если это была текущая сессия, вы вышли из аккаунта.');
    } catch {
      try {
        const latest = await getSessions();
        setSessions(latest);
        if (!latest.some((item) => item.id === session.id)) {
          setNotice('Сессия уже завершена. Список обновлён.');
          return;
        }
      } catch {
        // Keep the original action error when the session list cannot be refreshed.
      }
      setError('Не удалось завершить сессию. Попробуйте ещё раз.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLogoutAll = async () => {
    setBusyId('all');
    setError(null);
    setNotice(null);
    try {
      await logoutAll();
    } catch {
      setError('Не удалось завершить все сессии. Попробуйте ещё раз.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="sessions-page" aria-labelledby="sessions-title">
      <header className="sessions-page__header">
        <div>
          <h1 id="sessions-title">Активные сессии</h1>
          <p>Завершите сессии на устройствах, которыми больше не пользуетесь.</p>
        </div>
        <button className="button button-secondary" type="button" onClick={() => void handleLogoutAll()} disabled={isLoading || busyId !== null || sessions.length === 0}>
          {busyId === 'all' ? 'Завершаем...' : 'Завершить все'}
        </button>
      </header>
      {error ? <p role="alert" className="sessions-page__message sessions-page__message--error">{error}</p> : null}
      {notice ? <p role="status" className="sessions-page__message">{notice}</p> : null}
      {isLoading ? <p role="status">Загружаем сессии…</p> : null}
      {!isLoading && !error && sessions.length === 0 ? <p className="sessions-page__empty">Активных сессий нет.</p> : null}
      {!isLoading && sessions.length > 0 ? (
        <ul className="sessions-page__list">
          {sessions.map((session, index) => (
            <li className="sessions-page__item" key={session.id}>
              <div>
                <h2>Устройство {index + 1}</h2>
                <p>{session.userAgent || 'Браузер не определён'}</p>
                <dl>
                  <div><dt>Создана</dt><dd>{formatDate(session.createdAt)}</dd></div>
                  <div><dt>Последняя активность</dt><dd>{formatDate(session.lastUsedAt)}</dd></div>
                  <div><dt>Истекает</dt><dd>{formatDate(session.expiresAt)}</dd></div>
                </dl>
              </div>
              <button className="button button-secondary" type="button" aria-label={`Завершить сессию ${index + 1}`} onClick={() => void handleRevoke(session)} disabled={busyId !== null}>
                {busyId === session.id ? 'Завершаем...' : 'Завершить'}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
