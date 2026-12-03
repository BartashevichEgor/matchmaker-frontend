import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { getMyProject, getRoles, getSkills, setProjectStatus, type CatalogItem, type Project } from '../../shared/lib/api/cards-api';

export function ProjectsPage() {
  const { user } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skills, setSkills] = useState<CatalogItem[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [statusPending, setStatusPending] = useState(false);
  const [statusError, setStatusError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getMyProject(controller.signal), getRoles(controller.signal), getSkills(controller.signal)])
      .then(([mine, roleList, skillList]) => { setProject(mine); setRoles(roleList); setSkills(skillList); setState('ready'); })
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
  return <section className="profile-page" aria-labelledby="projects-title"><h1 id="projects-title">Мой проект</h1>
    {state === 'loading' ? <p role="status">Загружаем карточку…</p> : null}
    {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" onClick={() => setRetry((value) => value + 1)}>Повторить</button></div> : null}
    {state === 'ready' && !project ? <><p>Добавьте одну карточку проекта, чтобы искать специалистов.</p><Link className="button button-primary" to="/projects/create">Создать карточку проекта</Link></> : null}
    {project ? <article className="profile-card"><h2>{project.title}</h2><p>{project.description}</p><p>Статус: {project.status} · {project.visibility === 'published' ? 'Опубликован' : project.visibility === 'hidden' ? 'Скрыт' : 'Черновик'}</p>
      {user && String(project.owner_id) === user.id && project.status !== 'blocked' ? <div className="project-status-actions" aria-label="Статус проекта">
        <button className="button button-secondary" type="button" disabled={statusPending || project.status === 'open'} onClick={() => void changeStatus('open')}>Открыть проект</button>
        <button className="button button-secondary" type="button" disabled={statusPending || project.status === 'closed'} onClick={() => void changeStatus('closed')}>Закрыть проект</button>
      </div> : null}
      {statusError ? <p role="alert">{statusError}</p> : null}
      <p>Роли: {project.role_ids.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'не указаны'}</p>
      <div className="profile-chips">{project.skills.map((item) => <span key={item.skill_id}>{skills.find((skill) => skill.id === item.skill_id)?.name ?? 'Навык'}</span>)}</div>
      <Link className="button button-secondary" to="/projects/create?edit=1">Редактировать проект</Link>
    </article> : null}
  </section>;
}
