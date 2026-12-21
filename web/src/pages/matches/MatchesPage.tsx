import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { useAuth } from '../../app/providers/AuthProvider';
import { getMatches, type MatchRead } from '../../shared/lib/api/matching-api';
import { publicProfilePhotoUrl } from '../../shared/lib/api/profile-photo-api';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';

const PAGE_SIZE = 20;

export function MatchesPage() {
  useLocale();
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
        setError(reason instanceof ApiClientError ? reason.message : tr('could_not_load_matches'));
        setState('error');
      }
    });
    return () => controller.abort();
  }, [navigate, offset, retry]);

  return <section className="matches-page" aria-labelledby="matches-title">
    <h1 id="matches-title">{tr('matches')}</h1>
    {state === 'loading' ? <p role="status">{tr('loading_matches')}</p> : null}
    {state === 'error' ? <div role="alert"><p>{localizeMessage(error)}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>{tr('retry')}</button></div> : null}
    {state === 'ready' && matches.length === 0 && offset === 0 ? <p>{tr('no_mutual_matches_yet_they_will_appear_here')}</p> : null}
    {matches.map((match) => <article className="match-card" key={match.id}>
      <div className="match-card__main">
        <div className="match-card__project">
          <span>{match.project.kind === 'company' ? tr('company') : tr('project')}</span>
          <h2>{match.project.title}</h2>
        </div>
        <div className="match-card__identity">
          <ProfileAvatar name={match.candidate.display_name} src={publicProfilePhotoUrl(match.candidate.avatar_url)} className="match-card__avatar" />
          <div>
            <p><strong>{tr('developer_label')}</strong> {match.candidate.display_name}</p>
            {match.candidate.headline ? <p><strong>{tr('developer_role')}</strong> {match.candidate.headline}</p> : null}
          </div>
        </div>
        {match.candidate_joined ? <p className="match-card__membership" role="status">{user && String(match.candidate_id) === user.id ? tr('you_joined_the_project') : tr('the_candidate_joined_the_project')}</p> : null}
      </div>
      <div className="match-card__actions"><Link className="button button-primary" to={`/chat/${match.id}`}>{tr('open_chat')}</Link></div>
    </article>)}
    {state === 'ready' && offset > 0 ? <button className="button button-secondary" type="button" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>{tr('back')}</button> : null}
    {state === 'ready' && hasMore ? <button className="button button-primary" type="button" onClick={() => setOffset(offset + PAGE_SIZE)}>{tr('more')}</button> : null}
  </section>;
}
