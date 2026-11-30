import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { getMatches, type MatchRead } from '../../shared/lib/api/matching-api';

const PAGE_SIZE = 20;

export function MatchesPage() {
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
      <div>
        <p className="section-badge">Взаимная симпатия</p>
        <h2>{match.project.title}</h2>
        <p>Специалист: {match.candidate.display_name}</p>
        {match.candidate.headline ? <p>{match.candidate.headline}</p> : null}
      </div>
      <Link className="button button-primary" to={`/chat/${match.id}`}>Открыть чат</Link>
    </article>)}
    {state === 'ready' && offset > 0 ? <button className="button button-secondary" type="button" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Назад</button> : null}
    {state === 'ready' && hasMore ? <button className="button button-primary" type="button" onClick={() => setOffset(offset + PAGE_SIZE)}>Ещё</button> : null}
  </section>;
}
