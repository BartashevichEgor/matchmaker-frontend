import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyProject, getRoles, getSkills, type CatalogItem, type Project, type PublicProfile } from '../../shared/lib/api/cards-api';
import { getFavorites } from '../../shared/lib/api/favorites-api';
import { NOTIFICATIONS_UPDATED_EVENT, swipeDeveloperToProject, swipeProjectToDeveloper, type SwipeDecision } from '../../shared/lib/api/matching-api';
import { ApiClientError } from '../../shared/lib/api-client';
import { SegmentedTabs } from '../../shared/ui/SegmentedTabs';
import { DiscoveryCard } from '../../features/discovery-cards/ui/DiscoveryCard';

type FavoriteKind = 'profile' | 'project';

export function FavoritesPage() {
  useLocale();
  const [kind, setKind] = useState<FavoriteKind>('profile');
  const [cards, setCards] = useState<(Project | PublicProfile)[]>([]);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skills, setSkills] = useState<CatalogItem[]>([]);
  const [myProject, setMyProject] = useState<Project | null>(null);
  const [projectReady, setProjectReady] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const [offset, setOffset] = useState(0);
  const [pending, setPending] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getRoles(controller.signal), getSkills(controller.signal), getMyProject(controller.signal)])
      .then(([roleItems, skillItems, project]) => { setRoles(roleItems); setSkills(skillItems); setMyProject(project); setProjectReady(true); })
      .catch(() => { if (!controller.signal.aborted) setProjectReady(true); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController(); setState('loading'); setError('');
    getFavorites(kind, offset, 20, controller.signal).then((items) => { setCards(items); setState('ready'); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : tr('could_not_load_favorites')); setState('error'); } });
    return () => controller.abort();
  }, [kind, offset, retry]);

  const activeProject = projectReady && myProject?.status === 'open' && myProject.visibility === 'published' ? myProject : null;
  const swipe = async (card: Project | PublicProfile, decision: SwipeDecision) => {
    const id = kind === 'project' ? (card as Project).id : (card as PublicProfile).user_id;
    const key = `${kind}:${id}`;
    setPending(key); setNotice(''); setError('');
    try {
      const result = kind === 'project'
        ? await swipeDeveloperToProject(id, decision)
        : activeProject ? await swipeProjectToDeveloper(activeProject.id, id, decision)
          : (() => { throw new Error(tr('activate_your_project_card_to_review_developers')); })();
      if (result.match) window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
      setNotice(result.match ? tr('it_s_a_match_the_favorite_card_will_remain_in_the_list') : tr('application_sent_the_card_will_remain_in_favorites'));
    } catch (reason) {
      setError(reason instanceof ApiClientError ? reason.message : reason instanceof Error ? reason.message : tr('could_not_submit_the_action'));
    } finally { setPending(''); }
  };

  const onFavoriteChanged = (id: number, saved: boolean) => {
    if (!saved) setCards((current) => current.filter((item) => kind === 'project' ? (item as Project).id !== id : (item as PublicProfile).user_id !== id));
  };

  return <section className="profile-page" aria-labelledby="favorites-title"><h1 id="favorites-title">{tr('favorites')}</h1>
    <SegmentedTabs items={[{ value: 'profile', label: tr('developers') }, { value: 'project', label: tr('projects') }]} value={kind} ariaLabel={tr('favorite_type')} onChange={(next) => { if (next !== kind) { setState('loading'); setCards([]); setKind(next); setOffset(0); setNotice(''); setError(''); } }} />
    {state === 'loading' ? <p role="status">{tr('loading_favorites')}</p> : null}
    {state === 'error' ? <div role="alert"><p>{localizeMessage(error)}</p><button className="button button-primary" onClick={() => setRetry((value) => value + 1)}>{tr('retry')}</button></div> : null}
    {error && state === 'ready' ? <p role="alert">{localizeMessage(error)}</p> : null}
    {notice ? <p role="status">{localizeMessage(notice)}</p> : null}
    {kind === 'profile' && !activeProject && state === 'ready' ? <p>{tr('to_review_developers')} <Link to={myProject ? '/projects' : '/projects/create'}>{tr('create_or_activate_a_project_card')}</Link>.</p> : null}
    {state === 'ready' && cards.length === 0 ? <p>{tr('nothing_here_yet')}</p> : null}
    {state === 'ready' && cards.length > 0 ? <div className="favorites-page__cards">
      {kind === 'project' ? (cards as Project[]).map((project) => <DiscoveryCard key={project.id} kind="project" card={project} roles={roles} skills={skills} saved favoritesLoading={false} swipeDisabled={pending !== '' || project.status !== 'open' || project.visibility !== 'published'} swipeBusy={pending === `project:${project.id}`} returnTo="/favorites" onSwipe={(decision) => void swipe(project, decision)} onFavorite={(saved) => onFavoriteChanged(project.id, saved)} />)
        : (cards as PublicProfile[]).map((profile) => <DiscoveryCard key={profile.user_id} kind="profile" card={profile} roles={roles} skills={skills} saved favoritesLoading={false} swipeDisabled={pending !== '' || !activeProject} swipeBusy={pending === `profile:${profile.user_id}`} returnTo="/favorites" onSwipe={(decision) => void swipe(profile, decision)} onFavorite={(saved) => onFavoriteChanged(profile.user_id, saved)} />)}
    </div> : null}
    {state === 'ready' && offset > 0 ? <button className="button button-secondary" onClick={() => setOffset(Math.max(0, offset - 20))}>{tr('back')}</button> : null}
    {state === 'ready' && cards.length === 20 ? <button className="button button-primary" onClick={() => setOffset(offset + 20)}>{tr('more')}</button> : null}
  </section>;
}
