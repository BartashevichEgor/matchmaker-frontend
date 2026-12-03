import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { useAuth } from '../../app/providers/AuthProvider';
import { getMatch, getMatches, joinMatch, type MatchRead } from '../../shared/lib/api/matching-api';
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
  const [joiningMatchId, setJoiningMatchId] = useState<number | null>(null);
  const [joinError, setJoinError] = useState('');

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

  async function handleJoin(matchId: number) {
    if (joiningMatchId !== null) return;
    setJoiningMatchId(matchId);
    setJoinError('');
    try {
      await joinMatch(matchId);
      setMatches((current) => current.map((match) => match.id === matchId
        ? { ...match, candidate_joined: true, candidate_can_join: false }
        : match));
      try {
        const updated = await getMatch(matchId);
        setMatches((current) => current.map((match) => match.id === matchId ? updated : match));
      } catch {
        // The join succeeded; keep its confirmed state if the follow-up read fails.
      }
    } catch (reason) {
      setJoinError(reason instanceof ApiClientError ? reason.message : 'Не удалось присоединиться к проекту. Обновите список и попробуйте снова.');
    } finally {
      setJoiningMatchId(null);
    }
  }

  return <section className="matches-page" aria-labelledby="matches-title">
    <h1 id="matches-title">Мэтчи</h1>
    {state === 'loading' ? <p role="status">Загружаем мэтчи…</p> : null}
    {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button></div> : null}
    {joinError ? <p role="alert">{joinError}</p> : null}
    {state === 'ready' && matches.length === 0 && offset === 0 ? <p>Пока нет взаимных симпатий. Они появятся здесь.</p> : null}
    {matches.map((match) => <article className="match-card" key={match.id}>
      <div className="match-card__identity">
        <ProfileAvatar name={match.candidate.display_name} src={publicProfilePhotoUrl(match.candidate.avatar_url)} className="match-card__avatar" />
        <div>
        <p className="section-badge">Взаимная симпатия</p>
        <h2>{match.project.title}</h2>
        <p>Специалист: {match.candidate.display_name}</p>
        {match.candidate.headline ? <p>{match.candidate.headline}</p> : null}
        </div>
      </div>
      <Link className="button button-primary" to={`/chat/${match.id}`}>Открыть чат</Link>
      {match.candidate_joined ? <p role="status">{user && String(match.candidate_id) === user.id ? 'Вы присоединились к проекту.' : 'Кандидат присоединился к проекту.'}</p> : null}
      {user && String(match.candidate_id) === user.id && match.candidate_can_join && !match.candidate_joined ? <button className="button button-secondary" type="button" disabled={joiningMatchId !== null} onClick={() => void handleJoin(match.id)}>{joiningMatchId === match.id ? 'Подключаем…' : 'Принять участие'}</button> : null}
    </article>)}
    {state === 'ready' && offset > 0 ? <button className="button button-secondary" type="button" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Назад</button> : null}
    {state === 'ready' && hasMore ? <button className="button button-primary" type="button" onClick={() => setOffset(offset + PAGE_SIZE)}>Ещё</button> : null}
  </section>;
}
