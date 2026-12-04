import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';
import { ApiClientError } from '../../shared/lib/api-client';
import { getPublicProfile, getRoles, getSkills, type CatalogItem, type PublicProfile } from '../../shared/lib/api/cards-api';
import { publicProfilePhotoUrl } from '../../shared/lib/api/profile-photo-api';
import { safeGitHubUrl } from '../../shared/lib/safe-url';

export function ProfileCardDetailPage() {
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
  if (state === 'loading') return <p role="status">Загружаем карточку…</p>;
  if (state === 'missing') return <section className="profile-page"><h1>Карточка недоступна</h1><p>Профиль удалён, скрыт или больше недоступен.</p><button className="button button-secondary" onClick={() => navigate(back)}>Назад</button></section>;
  if (state === 'error' || !profile) return <section className="profile-page"><h1>Не удалось загрузить карточку</h1><p role="alert">Попробуйте вернуться и открыть карточку ещё раз.</p><button className="button button-secondary" onClick={() => navigate(back)}>Назад</button></section>;
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || `@${profile.username}`;
  const github = safeGitHubUrl(profile.github_url);
  const format = { remote: 'Удалённо', hybrid: 'Гибрид', onsite: 'В офисе' }[profile.work_format];
  return <section className="profile-page" aria-labelledby="profile-detail-title"><Link to={back}>← Назад</Link><article className="profile-card profile-card--detail">
    <div className="profile-card__identity"><ProfileAvatar name={name} src={publicProfilePhotoUrl(profile.avatar_url)} className="profile-card__avatar" /><div><h1 id="profile-detail-title">{name}</h1><p>{roles.find(({ id }) => id === profile.role_id)?.name ?? 'Специалист'}</p></div></div>
    <section><h2>О себе</h2><p>{profile.bio || 'Описание не добавлено.'}</p></section>
    <section><h2>Опыт</h2><p>{profile.experience || 'Опыт не указан.'}</p></section>
    <section><h2>Интересы</h2><p>{profile.interests || 'Интересы не указаны.'}</p></section>
    <section><h2>Формат работы</h2><p>{format}</p></section>
    <section><h2>Навыки</h2><div className="profile-chips">{profile.skills.map(({ skill_id, level }) => <span key={skill_id}>{skills.find(({ id }) => id === skill_id)?.name ?? 'Навык'} · {level}/5</span>)}</div></section>
    {github ? <a href={github} target="_blank" rel="noopener noreferrer">Открыть GitHub</a> : null}
  </article></section>;
}
