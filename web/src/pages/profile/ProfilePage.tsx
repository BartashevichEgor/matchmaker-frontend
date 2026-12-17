import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { getProfile, getRole, getRoles, getSkills, type CatalogItem, type Profile } from '../../shared/lib/api/cards-api';
import { OwnerProfileHeader } from '../../entities/profile/ui/OwnerProfileHeader';
import { safeGitHubUrl } from '../../shared/lib/safe-url';
import { getOwnProfilePhoto } from '../../shared/lib/api/profile-photo-api';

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
    Promise.all([getProfile(controller.signal), getRoles(controller.signal), getSkills(controller.signal)]).then(async ([card, roleList, skillList]) => {
      let allRoles = roleList;
      if (card.role_id && !roleList.some((role) => role.id === card.role_id)) {
        try { allRoles = [...roleList, await getRole(card.role_id, controller.signal)]; }
        catch { /* Older profiles remain readable if their role was removed from the catalog. */ }
      }
      setProfile(card); setRoles(allRoles); setSkillsCatalog(skillList);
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
  const githubUrl = safeGitHubUrl(profile.github_url);

  return (
    <section className="profile-page" aria-labelledby="profile-title">
      <h1 id="profile-title">Мой профиль</h1>
      <article className="profile-card">
        <OwnerProfileHeader profile={{ ...profile, username: user?.username ?? profile.username }} roles={roles} activeMode="profile" photoUrl={photoUrl ?? null} />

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
