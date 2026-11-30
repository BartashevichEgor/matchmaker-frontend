import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyProject, getRoles, getSkills, type CatalogItem, type Project } from '../../shared/lib/api/cards-api';

export function ProjectsPage() {
  const [project, setProject] = useState<Project | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skills, setSkills] = useState<CatalogItem[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getMyProject(controller.signal), getRoles(controller.signal), getSkills(controller.signal)])
      .then(([mine, roleList, skillList]) => { setProject(mine); setRoles(roleList); setSkills(skillList); setState('ready'); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : 'Не удалось загрузить карточку проекта.'); setState('error'); } });
    return () => controller.abort();
  }, [retry]);
  return <section className="profile-page" aria-labelledby="projects-title"><h1 id="projects-title">Мой проект</h1>
    {state === 'loading' ? <p role="status">Загружаем карточку…</p> : null}
    {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" onClick={() => setRetry((value) => value + 1)}>Повторить</button></div> : null}
    {state === 'ready' && !project ? <><p>Добавьте одну карточку проекта, чтобы искать специалистов.</p><Link className="button button-primary" to="/projects/create">Создать карточку проекта</Link></> : null}
    {project ? <article className="profile-card"><h2>{project.title}</h2><p>{project.description}</p><p>Статус: {project.status} · {project.visibility === 'published' ? 'Опубликован' : project.visibility === 'hidden' ? 'Скрыт' : 'Черновик'}</p>
      <p>Роли: {project.role_ids.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'не указаны'}</p>
      <div className="profile-chips">{project.skills.map((item) => <span key={item.skill_id}>{skills.find((skill) => skill.id === item.skill_id)?.name ?? 'Навык'}</span>)}</div>
      <Link className="button button-secondary" to="/projects/create?edit=1">Редактировать проект</Link>
    </article> : null}
  </section>;
}
