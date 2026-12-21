import { localizeMessage, tr, useLocale } from '../../../shared/i18n/index';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ProfileAvatar } from '../../../entities/profile/ui/ProfileAvatar';
import type { CatalogItem, Project, PublicProfile } from '../../../shared/lib/api/cards-api';
import { removeFavorite, saveFavorite } from '../../../shared/lib/api/favorites-api';
import { publicProfilePhotoUrl } from '../../../shared/lib/api/profile-photo-api';
import { safeGitHubUrl } from '../../../shared/lib/safe-url';
import { ApiClientError } from '../../../shared/lib/api-client';
import type { SwipeDecision } from '../../../shared/lib/api/matching-api';

type Props = ({ kind: 'profile'; card: PublicProfile } | { kind: 'project'; card: Project }) & {
  roles: CatalogItem[];
  skills: CatalogItem[];
  saved: boolean;
  favoritesLoading?: boolean;
  swipeDisabled?: boolean;
  swipeBusy?: boolean;
  returnTo: '/feed' | '/favorites';
  onSwipe(decision: SwipeDecision): void;
  onFavorite(saved: boolean): void;
};

export function DiscoveryCard(props: Props) {
  useLocale();
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [favoriteError, setFavoriteError] = useState('');
  const kind = props.kind;
  const id = kind === 'project' ? props.card.id : props.card.user_id;
  const name = kind === 'project' ? props.card.title : [props.card.first_name, props.card.last_name].filter(Boolean).join(' ') || `@${props.card.username}`;
  const detailsTo = kind === 'project' ? `/projects/${id}` : `/profiles/${id}`;
  const githubUrl = props.kind === 'profile' ? safeGitHubUrl(props.card.github_url) : null;
  const toggleFavorite = async () => {
    setFavoriteBusy(true); setFavoriteError('');
    try {
      if (props.saved) await removeFavorite(kind, id); else await saveFavorite(kind, id);
      props.onFavorite(!props.saved);
    } catch (cause) {
      setFavoriteError(cause instanceof ApiClientError ? cause.message : tr('could_not_update_favorites'));
    } finally { setFavoriteBusy(false); }
  };
  const roleNames = kind === 'project'
    ? props.card.role_ids.map((roleId) => props.roles.find(({ id }) => id === roleId)?.name).filter(Boolean)
    : [props.roles.find(({ id }) => id === props.card.role_id)?.name ?? tr('developer')];
  return <article className={`catalog-card ${kind === 'project' ? 'catalog-card--project' : 'catalog-card--specialist'}`}>
    <div className={`catalog-card__cover ${kind === 'project' ? 'catalog-card__cover--project' : 'catalog-card__cover--portrait'}`}>
      {kind === 'project' ? <><strong>{props.card.title}</strong><span>{props.card.status === 'open' ? tr('open_to_members') : props.card.status}</span></>
        : <ProfileAvatar name={name} src={publicProfilePhotoUrl(props.card.avatar_url)} className="catalog-card__initials" />}
    </div>
    <div className="catalog-card__title-row"><h2>{name}</h2><button className={`catalog-card__bookmark${props.saved ? ' is-saved' : ''}`} type="button" aria-label={props.saved ? tr('remove_from_favorites') : tr('save_to_favorites')} aria-pressed={props.saved} disabled={favoriteBusy || props.favoritesLoading} onClick={() => void toggleFavorite()}><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="catalog-bookmark-icon"><path className={props.saved ? 'is-filled' : ''} d="M7 3.75h10A1.75 1.75 0 0 1 18.75 5.5v15L12 16.25l-6.75 4.25v-15A1.75 1.75 0 0 1 7 3.75Z" /></svg></button></div>
    {favoriteError ? <p role="alert" className="catalog-card__error">{localizeMessage(favoriteError)}</p> : null}
    <p className="catalog-card__role">{kind === 'project' ? roleNames.length ? tr('roles', { v0: (roleNames.join(', ')) }) : tr('looking_for_team_members') : roleNames[0]}</p>
    <div className="catalog-card__chips">{props.card.skills.map(({ skill_id }) => <span key={skill_id}>{props.skills.find(({ id }) => id === skill_id)?.name ?? tr('skill_label')}</span>)}</div>
    <p className="catalog-card__description">{kind === 'project' ? props.card.description : props.card.bio}</p>
    {kind === 'profile' && props.card.experience ? <p><strong>{tr('experience')}</strong> {props.card.experience}</p> : null}
    {githubUrl ? <a href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a> : null}
    <Link to={detailsTo} state={{ from: props.returnTo }}>{tr('learn_more')}</Link>
    <div className="catalog-card__actions">
      <button className="catalog-card__action" type="button" aria-label={tr('skip', { v0: (kind === 'project' ? tr('project_noun') : tr('profile_noun')), v1: name })} disabled={props.swipeDisabled || props.swipeBusy} onClick={() => props.onSwipe('pass')}><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="catalog-action-icon"><path d="m6 6 12 12M18 6 6 18" /></svg></button>
      <button className="catalog-card__action catalog-card__action--like" type="button" aria-label={tr('like', { v0: (kind === 'project' ? tr('project_noun') : tr('profile_noun')), v1: name })} aria-busy={props.swipeBusy} disabled={props.swipeDisabled || props.swipeBusy} onClick={() => props.onSwipe('like')}><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className="catalog-action-icon"><path d="M20.25 8.5c0 5.25-8.25 10-8.25 10S3.75 13.75 3.75 8.5A4.25 4.25 0 0 1 12 6.8a4.25 4.25 0 0 1 8.25 1.7Z" /></svg></button>
    </div>
  </article>;
}
