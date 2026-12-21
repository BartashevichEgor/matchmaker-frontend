import { tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';
import { ApiClientError } from '../../shared/lib/api-client';
import { getPublicProfile, getRoles, getSkills, type CatalogItem, type PublicProfile } from '../../shared/lib/api/cards-api';
import { publicProfilePhotoUrl } from '../../shared/lib/api/profile-photo-api';
import { safeGitHubUrl } from '../../shared/lib/safe-url';

export function ProfileCardDetailPage() {
  useLocale();
  const { userId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skills, setSkills] = useState<CatalogItem[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'missing'>('loading');
  useEffect(() => {
    const id = Number(userId);
    if (!Number.isSafeInteger(id) || id < 1) { setState('missing'); return; }
    const controller = new AbortController();
    Promise.all([getPublicProfile(id, controller.signal), getRoles(controller.signal), getSkills(controller.signal)])
      .then(([item, roleList, skillList]) => { setProfile(item); setRoles(roleList); setSkills(skillList); setState('ready'); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setState(error instanceof ApiClientError && error.status === 404 ? 'missing' : 'error'); });
    return () => controller.abort();
  }, [userId]);
  const back = location.state?.from === '/feed' || location.state?.from === '/favorites' ? location.state.from : '/feed';
  if (state === 'loading') return <p role="status">{tr('loading_card')}</p>;
  if (state === 'missing') return <section className="profile-page"><h1>{tr('card_unavailable')}</h1><p>{tr('the_profile_was_deleted_hidden_or_is_no_longer_available')}</p><button className="button button-secondary" onClick={() => navigate(back)}>{tr('back')}</button></section>;
  if (state === 'error' || !profile) return <section className="profile-page"><h1>{tr('could_not_load_the_card')}</h1><p role="alert">{tr('try_going_back_and_opening_the_card_again')}</p><button className="button button-secondary" onClick={() => navigate(back)}>{tr('back')}</button></section>;
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || `@${profile.username}`;
  const github = safeGitHubUrl(profile.github_url);
  const format = { remote: tr('remote'), hybrid: tr('hybrid'), onsite: tr('on_site') }[profile.work_format];
  return <section className="profile-page" aria-labelledby="profile-detail-title"><Link to={back}>{tr('back_with_arrow')}</Link><article className="profile-card profile-card--detail">
    <div className="profile-card__identity"><ProfileAvatar name={name} src={publicProfilePhotoUrl(profile.avatar_url)} className="profile-card__avatar" /><div><h1 id="profile-detail-title">{name}</h1><p>{roles.find(({ id }) => id === profile.role_id)?.name ?? tr('developer')}</p></div></div>
    <section><h2>{tr('about')}</h2><p>{profile.bio || tr('no_description_added')}</p></section>
    <section><h2>{tr('experience_label')}</h2><p>{profile.experience || tr('no_experience_listed')}</p></section>
    <section><h2>{tr('interests')}</h2><p>{profile.interests || tr('no_interests_listed')}</p></section>
    <section><h2>{tr('work_format')}</h2><p>{format}</p></section>
    <section><h2>{tr('skills')}</h2><div className="profile-chips">{profile.skills.map(({ skill_id, level }) => <span key={skill_id}>{skills.find(({ id }) => id === skill_id)?.name ?? tr('skill_label')} · {level}/5</span>)}</div></section>
    {github ? <a href={github} target="_blank" rel="noopener noreferrer">{tr('open_github')}</a> : null}
  </article></section>;
}
