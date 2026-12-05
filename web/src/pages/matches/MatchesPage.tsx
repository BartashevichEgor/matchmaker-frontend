import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { useAuth } from '../../app/providers/AuthProvider';
import { getMatches, type MatchRead } from '../../shared/lib/api/matching-api';
import { publicProfilePhotoUrl } from '../../shared/lib/api/profile-photo-api';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';

const PAGE_SIZE = 20;

export function MatchesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [matches, setMatches] = useState<MatchRead[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    setError('');
    getMatches(offset, PAGE_SIZE, controller.signal).then((page) => {
      setMatches(page);
      setHasMore(page.length === PAGE_SIZE);
      setState('ready');
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        if (reason instanceof ApiClientError && reason.status === 401) {
          navigate('/login', { replace: true });
          return;
        }
        setError(reason instanceof ApiClientError ? reason.message : 'Не удалось загрузить мэтчи.');
        setState('error');
      }
    });
    return () => controller.abort();
  }, [navigate, offset, retry]);

  return <section className="matches-page" aria-labelledby="matches-title">
    <h1 id="matches-title">Мэтчи</h1>
    {state === 'loading' ? <p role="status">Загружаем мэтчи…</p> : null}
    {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button></div> : null}
    {state === 'ready' && matches.length === 0 && offset === 0 ? <p>Пока нет взаимных симпатий. Они появятся здесь.</p> : null}
    {matches.map((match) => <article className="match-card" key={match.id}>
      <div className="match-card__main">
        <p className="section-badge">Взаимная симпатия</p>
        <div className="match-card__project">
          <span>{match.project.kind === 'company' ? 'Компания' : 'Проект'}</span>
          <h2>{match.project.title}</h2>
        </div>
        <div className="match-card__identity">
          <ProfileAvatar name={match.candidate.display_name} src={publicProfilePhotoUrl(match.candidate.avatar_url)} className="match-card__avatar" />
          <div>
            <p><strong>Специалист:</strong> {match.candidate.display_name}</p>
            {match.candidate.headline ? <p><strong>Роль специалиста:</strong> {match.candidate.headline}</p> : null}
          </div>
        </div>
        {match.candidate_joined ? <p className="match-card__membership" role="status">{user && String(match.candidate_id) === user.id ? 'Вы присоединились к проекту.' : 'Кандидат присоединился к проекту.'}</p> : null}
      </div>
      <div className="match-card__actions"><Link className="button button-primary" to={`/chat/${match.id}`}>Открыть чат</Link></div>
    </article>)}
    {state === 'ready' && offset > 0 ? <button className="button button-secondary" type="button" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Назад</button> : null}
    {state === 'ready' && hasMore ? <button className="button button-primary" type="button" onClick={() => setOffset(offset + PAGE_SIZE)}>Ещё</button> : null}
  </section>;
}
