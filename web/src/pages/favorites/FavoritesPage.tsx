import { useEffect, useState } from 'react';
import { getFavorites } from '../../shared/lib/api/favorites-api';
import type { Project, PublicProfile } from '../../shared/lib/api/cards-api';
import { publicProfilePhotoUrl } from '../../shared/lib/api/profile-photo-api';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';

export function FavoritesPage() {
  const [kind, setKind] = useState<'profile' | 'project'>('profile');
  const [cards, setCards] = useState<(Project | PublicProfile)[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setState('loading'); setError('');
    getFavorites(kind, offset, 20, controller.signal).then((items) => { setCards(items); setState('ready'); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : 'Не удалось загрузить избранное.'); setState('error'); } });
    return () => controller.abort();
  }, [kind, offset, retry]);
  return <section className="profile-page" aria-labelledby="favorites-title"><h1 id="favorites-title">Избранное</h1>
    <div className="catalog-switcher" role="tablist" aria-label="Тип избранного">
      <button type="button" role="tab" aria-selected={kind === 'profile'} onClick={() => { setState('loading'); setCards([]); setKind('profile'); setOffset(0); }}>Специалисты</button>
      <button type="button" role="tab" aria-selected={kind === 'project'} onClick={() => { setState('loading'); setCards([]); setKind('project'); setOffset(0); }}>Проекты</button>
    </div>
    {state === 'loading' ? <p role="status">Загружаем избранное…</p> : null}
    {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" onClick={() => setRetry((value) => value + 1)}>Повторить</button></div> : null}
    {state === 'ready' && cards.length === 0 ? <p>Здесь пока ничего нет.</p> : null}
    {state === 'ready' && kind === 'project' && (cards as Project[]).map((project) => <article className="profile-card" key={project.id}><h2>{project.title}</h2><p>{project.description}</p></article>)}
    {state === 'ready' && kind === 'profile' && (cards as PublicProfile[]).map((profile) => { const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || `@${profile.username}`; return <article className="profile-card" key={profile.user_id}><div className="profile-card__identity"><ProfileAvatar name={name} src={publicProfilePhotoUrl(profile.avatar_url)} className="profile-card__avatar" /><h2>{name}</h2></div><p>{profile.bio}</p></article>; })}
    {state === 'ready' && offset > 0 ? <button className="button button-secondary" onClick={() => setOffset(Math.max(0, offset - 20))}>Назад</button> : null}
    {state === 'ready' && cards.length === 20 ? <button className="button button-primary" onClick={() => setOffset(offset + 20)}>Ещё</button> : null}
  </section>;
}
