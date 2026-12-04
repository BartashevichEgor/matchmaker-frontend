import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { getProject, getRoles, getSkills, type CatalogItem, type Project } from '../../shared/lib/api/cards-api';
import { API_BASE_URL } from '../../shared/lib/auth/api-auth-service';

function safeWebsite(value: string | null) {
  if (!value) return null;
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}

function safeLogo(value: string | null) {
  if (!value) return null;
  try {
    const base = new URL(API_BASE_URL);
    const url = new URL(value, base);
    return url.origin === base.origin && (url.protocol === 'https:' || url.protocol === 'http:') ? url.href : null;
  } catch { return null; }
}

export function ProjectCardDetailPage() {
  const { projectId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skills, setSkills] = useState<CatalogItem[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error' | 'missing'>('loading');
  useEffect(() => {
    const id = Number(projectId);
    if (!Number.isSafeInteger(id) || id < 1) { setState('missing'); return; }
    const controller = new AbortController();
    Promise.all([getProject(id, controller.signal), getRoles(controller.signal), getSkills(controller.signal)])
      .then(([item, roleList, skillList]) => { setProject(item); setRoles(roleList); setSkills(skillList); setState('ready'); })
      .catch((error: unknown) => { if (!controller.signal.aborted) setState(error instanceof ApiClientError && error.status === 404 ? 'missing' : 'error'); });
    return () => controller.abort();
  }, [projectId]);
  const back = location.state?.from === '/feed' || location.state?.from === '/favorites' ? location.state.from : '/feed';
  if (state === 'loading') return <p role="status">Загружаем карточку…</p>;
  if (state === 'missing') return <section className="profile-page"><h1>Карточка недоступна</h1><p>Проект удалён, скрыт или больше недоступен.</p><button className="button button-secondary" onClick={() => navigate(back)}>Назад</button></section>;
  if (state === 'error' || !project) return <section className="profile-page"><h1>Не удалось загрузить карточку</h1><p role="alert">Попробуйте вернуться и открыть карточку ещё раз.</p><button className="button button-secondary" onClick={() => navigate(back)}>Назад</button></section>;
  const format = { remote: 'Удалённо', hybrid: 'Гибрид', onsite: 'В офисе' }[project.work_format];
  const commitment = { full_time: 'Полная занятость', part_time: 'Частичная занятость', flexible: 'Гибкий график' }[project.commitment];
  const website = safeWebsite(project.website_url);
  const logo = safeLogo(project.logo_url);
  return <section className="profile-page" aria-labelledby="project-detail-title"><Link to={back}>← Назад</Link><article className="profile-card profile-card--detail">
    {logo ? <img className="project-detail__logo" src={logo} alt={`Логотип ${project.title}`} referrerPolicy="no-referrer" /> : null}
    <p>{project.kind === 'company' ? 'Компания' : 'Проект'} · {project.status === 'open' ? 'Ищет участников' : project.status === 'blocked' ? 'На проверке' : 'Набор приостановлен'}</p>
    <h1 id="project-detail-title">{project.title}</h1>
    <section><h2>О проекте</h2><p>{project.description}</p></section>
    <section><h2>Формат работы</h2><p>{format}</p></section>
    <section><h2>Занятость</h2><p>{commitment}</p></section>
    <section><h2>Ищем роли</h2><p>{project.role_ids.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || 'Роли не указаны.'}</p></section>
    <section><h2>Требуемые навыки</h2><div className="profile-chips">{project.skills.map(({ skill_id }) => <span key={skill_id}>{skills.find(({ id }) => id === skill_id)?.name ?? 'Навык'}</span>)}</div></section>
    {website ? <a href={website} target="_blank" rel="noopener noreferrer">Открыть сайт проекта</a> : null}
  </article></section>;
}
