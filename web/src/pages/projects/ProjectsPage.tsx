import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { getMyProject, getProfile, getRole, getRoles, getSkills, setProjectStatus, type CatalogItem, type Profile, type Project } from '../../shared/lib/api/cards-api';
import { safeHttpsUrl, safeProjectLogoUrl } from '../../shared/lib/safe-url';
import { getOwnProfilePhoto } from '../../shared/lib/api/profile-photo-api';
import { OwnerProfileHeader } from '../../entities/profile/ui/OwnerProfileHeader';

export function ProjectsPage() {
  const { user } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skills, setSkills] = useState<CatalogItem[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [statusPending, setStatusPending] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>();
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getMyProject(controller.signal), getProfile(controller.signal), getRoles(controller.signal), getSkills(controller.signal)])
      .then(async ([mine, ownProfile, roleList, skillList]) => {
        let allRoles = roleList;
        if (mine) {
          const missingRoleIds = mine.role_ids.filter((id) => !roleList.some((role) => role.id === id));
          const hydratedRoles = await Promise.all(missingRoleIds.map((id) => getRole(id, controller.signal).catch(() => null)));
          allRoles = [...roleList, ...hydratedRoles.filter((role): role is CatalogItem => role !== null)];
        }
        setProject(mine); setProfile(ownProfile); setRoles(allRoles); setSkills(skillList); setState('ready');
        if (ownProfile.has_photo) getOwnProfilePhoto().then((blob) => {
          if (!controller.signal.aborted) setPhotoUrl(URL.createObjectURL(blob));
        }).catch(() => undefined);
      })
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : 'Не удалось загрузить карточку проекта.'); setState('error'); } });
    return () => controller.abort();
  }, [retry]);
  async function changeStatus(status: 'open' | 'closed') {
    if (!project || statusPending) return;
    setStatusPending(true);
    setStatusError('');
    try {
      setProject(await setProjectStatus(project.id, status));
    } catch (reason) {
      setStatusError(reason instanceof Error ? reason.message : 'Не удалось изменить статус проекта.');
    } finally {
      setStatusPending(false);
    }
  }
  const website = project ? safeHttpsUrl(project.website_url) : null;
  const logo = project ? safeProjectLogoUrl(project.logo_url) : null;
  const isOwner = Boolean(project && user && String(project.owner_id) === user.id);
  return <section className="profile-page" aria-labelledby="projects-title"><h1 id="projects-title">Мой проект</h1>
    {state === 'loading' ? <p role="status">Загружаем карточку…</p> : null}
    {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" onClick={() => setRetry((value) => value + 1)}>Повторить</button></div> : null}
    {state === 'ready' && !project ? <><p>Добавьте одну карточку проекта, чтобы искать специалистов.</p><Link className="button button-primary" to="/projects/create">Создать карточку проекта</Link></> : null}
    {project ? <article className="profile-card profile-card--detail">
      {isOwner && profile ? <OwnerProfileHeader profile={profile} roles={roles} activeMode="project" photoUrl={photoUrl ?? null} projectEditAllowed={project.status !== 'blocked'} /> : null}
      {logo ? <img className="project-detail__logo" src={logo} alt={`Логотип ${project.title}`} referrerPolicy="no-referrer" /> : null}
      <p>{project.kind === 'company' ? 'Компания' : 'Проект'} · {project.work_format === 'remote' ? 'Удалённо' : project.work_format === 'hybrid' ? 'Гибрид' : 'В офисе'}</p>
      <h2>{project.title}</h2>
      <div className="profile-details project-details">
        <section><h2>О проекте</h2><p>{project.description}</p></section>
        <section><h2>Ищем роли</h2><p>{project.role_ids.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'Роли не указаны.'}</p></section>
        <section><h2>Требуемые навыки</h2><div className="profile-chips">{project.skills.map((item) => <span key={item.skill_id}>{skills.find((skill) => skill.id === item.skill_id)?.name ?? 'Навык'}</span>)}</div></section>
        <section><h2>Занятость</h2><p>{project.commitment === 'full_time' ? 'Полная занятость' : project.commitment === 'part_time' ? 'Частичная занятость' : 'Гибкий график'}</p></section>
        {website ? <section><h2>Сайт</h2><p><a href={website} target="_blank" rel="noopener noreferrer">{website}</a></p></section> : null}
      </div>
      {user && String(project.owner_id) === user.id ? project.status === 'blocked' ? <p role="status">Карточка приостановлена модерацией. Свяжитесь с поддержкой, если считаете это ошибкой.</p>
        : project.visibility !== 'published' ? <div role="status"><p>Карточка не опубликована. Отредактируйте и сохраните её, чтобы опубликовать.</p><Link className="button button-secondary" to="/projects/create?edit=1">Редактировать и опубликовать</Link></div>
          : <div className="project-status-actions" aria-label="Статус проекта"><p role="status">{project.status === 'open' ? 'Карточка активна и видна в каталоге.' : 'Карточка неактивна и скрыта из каталога.'}</p>
            <button className={`button project-status-action ${project.status === 'open' ? 'project-status-action--deactivate' : 'project-status-action--activate'}`} type="button" disabled={statusPending} onClick={() => void changeStatus(project.status === 'open' ? 'closed' : 'open')}>{statusPending ? 'Обновляем…' : project.status === 'open' ? 'Деактивировать карточку проекта' : 'Активировать карточку проекта'}</button>
          </div> : null}
      {statusError ? <p role="alert">{statusError}</p> : null}
    </article> : null}
  </section>;
}
