import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { getProfile, getRoles, getSkills, type CatalogItem, type Profile } from '../../shared/lib/api/cards-api';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';
import { safeGitHubUrl } from '../../shared/lib/safe-url';
import { getOwnProfilePhoto } from '../../shared/lib/api/profile-photo-api';

function BookmarkIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="profile-bookmark-icon">
      <path d="M7 4.75A1.75 1.75 0 0 1 8.75 3h6.5A1.75 1.75 0 0 1 17 4.75V21l-5-3-5 3V4.75Z" />
    </svg>
  );
}

export function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skillsCatalog, setSkillsCatalog] = useState<CatalogItem[]>([]);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [photoUrl, setPhotoUrl] = useState<string>();
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getProfile(controller.signal), getRoles(controller.signal), getSkills(controller.signal)]).then(([card, roleList, skillList]) => {
      setProfile(card); setRoles(roleList); setSkillsCatalog(skillList);
      if (card.has_photo) getOwnProfilePhoto().then((blob) => {
        if (!controller.signal.aborted) setPhotoUrl(URL.createObjectURL(blob));
      }).catch(() => undefined);
    }).catch((error: unknown) => { if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Не удалось загрузить профиль.'); });
    return () => controller.abort();
  }, [retry]);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setLogoutError(null);
    setIsLoggingOut(true);

    try {
      await logout();
      navigate('/register', { replace: true });
    } catch {
      setLogoutError('Не удалось выйти из аккаунта. Попробуйте ещё раз.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (loadError) return <section role="alert"><p>{loadError}</p><button className="button button-primary" onClick={() => { setLoadError(''); setRetry((value) => value + 1); }}>Повторить</button></section>;
  if (!profile) return <p role="status">Загружаем профиль…</p>;
  const profileName = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || `@${profile.username}`;
  const role = roles.find((item) => item.id === profile.role_id)?.name ?? 'Роль не указана';
  const githubUrl = safeGitHubUrl(profile.github_url);

  return (
    <section className="profile-page" aria-labelledby="profile-title">
      <h1 id="profile-title">Мой профиль</h1>
      <article className="profile-card">
        <div className="profile-card__identity">
          <ProfileAvatar name={profileName} src={photoUrl} className="profile-card__avatar" />
          <div>
            <h2>{profileName}</h2>
            <p className="profile-card__username">@{user?.username ?? profile.username}</p>
            <p className="profile-card__role">{role}</p>
          </div>
        </div>

        <Link className="profile-favorite" to="/favorites">
          <BookmarkIcon />
          <span><strong>Избранное</strong><small>Сохранённые анкеты и проекты</small></span>
        </Link>
        <nav className="profile-card__actions" aria-label="Действия с профилем">
          <Link className="button button-secondary profile-card__edit" to="/profile/create?step=1">
            Редактировать профиль
          </Link>
          <Link className="button button-primary profile-card__project" to="/projects">Мой проект</Link>
        </nav>

        <div className="profile-details">
          <section>
            <h2>О себе</h2>
            <p>{profile.bio || 'Описание пока не добавлено.'}</p>
          </section>
          <section>
            <h2>Навыки</h2>
            <div className="profile-chips">{profile.skills.map((skill) => <span key={skill.skill_id}>{skillsCatalog.find((item) => item.id === skill.skill_id)?.name ?? 'Навык'}</span>)}</div>
          </section>
          <p><strong>Опыт:</strong> {profile.experience || 'Не указан'}</p>
          {githubUrl ? <a href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a> : null}
        </div>

        <button
          className="button button-secondary profile-card__logout"
          type="button"
          onClick={() => void handleLogout()}
          disabled={isLoggingOut}
          aria-busy={isLoggingOut}
        >
          {isLoggingOut ? 'Выход...' : 'Выйти из профиля'}
        </button>
        {logoutError ? <p className="profile-card__error" role="alert">{logoutError}</p> : null}
      </article>
    </section>
  );
}
