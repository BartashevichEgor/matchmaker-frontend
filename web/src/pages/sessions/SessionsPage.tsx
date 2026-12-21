import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import type { WebSession } from '../../shared/lib/auth/auth-types';

function formatDate(value: string | number | null, locale: string): string {
  if (value === null) return tr('never_used');
  const date = new Date(typeof value === 'number' ? value * 1000 : value);
  return Number.isNaN(date.getTime()) ? tr('unknown_date') : date.toLocaleString(locale);
}

export function SessionsPage() {
  const locale = useLocale();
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
      if (active) setError(tr('could_not_load_sessions_try_refreshing_the_page'));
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
      setNotice(tr('session_ended_if_this_was_your_current_session_you_have_been_logg'));
    } catch {
      try {
        const latest = await getSessions();
        setSessions(latest);
        if (!latest.some((item) => item.id === session.id)) {
          setNotice(tr('session_already_ended_the_list_has_been_refreshed'));
          return;
        }
      } catch {
        // Keep the original action error when the session list cannot be refreshed.
      }
      setError(tr('could_not_end_the_session_please_try_again'));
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
      setError(tr('could_not_end_all_sessions_please_try_again'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="sessions-page" aria-labelledby="sessions-title">
      <header className="sessions-page__header">
        <div>
          <h1 id="sessions-title">{tr('active_sessions')}</h1>
          <p>{tr('end_sessions_on_devices_you_no_longer_use')}</p>
        </div>
        <button className="button button-secondary" type="button" onClick={() => void handleLogoutAll()} disabled={isLoading || busyId !== null || sessions.length === 0}>
          {busyId === 'all' ? tr('ending') : tr('end_all')}
        </button>
      </header>
      {error ? <p role="alert" className="sessions-page__message sessions-page__message--error">{localizeMessage(error)}</p> : null}
      {notice ? <p role="status" className="sessions-page__message">{localizeMessage(notice)}</p> : null}
      {isLoading ? <p role="status">{tr('loading_sessions')}</p> : null}
      {!isLoading && !error && sessions.length === 0 ? <p className="sessions-page__empty">{tr('no_active_sessions')}</p> : null}
      {!isLoading && sessions.length > 0 ? (
        <ul className="sessions-page__list">
          {sessions.map((session, index) => (
            <li className="sessions-page__item" key={session.id}>
              <div>
                <h2>{tr('device')} {index + 1}</h2>
                <p>{session.userAgent || tr('unknown_browser')}</p>
                <dl>
                  <div><dt>{tr('created')}</dt><dd>{formatDate(session.createdAt, locale)}</dd></div>
                  <div><dt>{tr('last_active')}</dt><dd>{formatDate(session.lastUsedAt, locale)}</dd></div>
                  <div><dt>{tr('expires')}</dt><dd>{formatDate(session.expiresAt, locale)}</dd></div>
                </dl>
              </div>
              <button className="button button-secondary" type="button" aria-label={tr('end_session', { v0: (index + 1) })} onClick={() => void handleRevoke(session)} disabled={busyId !== null}>
                {busyId === session.id ? tr('ending') : tr('end')}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
