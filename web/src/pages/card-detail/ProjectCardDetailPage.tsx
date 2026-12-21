import { tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { getProject, getRoles, getSkills, type CatalogItem, type Project } from '../../shared/lib/api/cards-api';
import { safeHttpsUrl, safeProjectLogoUrl } from '../../shared/lib/safe-url';

export function ProjectCardDetailPage() {
  useLocale();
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
  if (state === 'loading') return <p role="status">{tr('loading_card')}</p>;
  if (state === 'missing') return <section className="profile-page"><h1>{tr('card_unavailable')}</h1><p>{tr('the_project_was_deleted_hidden_or_is_no_longer_available')}</p><button className="button button-secondary" onClick={() => navigate(back)}>{tr('back')}</button></section>;
  if (state === 'error' || !project) return <section className="profile-page"><h1>{tr('could_not_load_the_card')}</h1><p role="alert">{tr('try_going_back_and_opening_the_card_again')}</p><button className="button button-secondary" onClick={() => navigate(back)}>{tr('back')}</button></section>;
  const format = { remote: tr('remote'), hybrid: tr('hybrid'), onsite: tr('on_site') }[project.work_format];
  const commitment = { full_time: tr('full_time'), part_time: tr('part_time'), flexible: tr('flexible_schedule') }[project.commitment];
  const website = safeHttpsUrl(project.website_url);
  const logo = safeProjectLogoUrl(project.logo_url);
  return <section className="profile-page" aria-labelledby="project-detail-title"><Link to={back}>{tr('back_with_arrow')}</Link><article className="profile-card profile-card--detail">
    {logo ? <img className="project-detail__logo" src={logo} alt={tr('logo_for', { v0: project.title })} referrerPolicy="no-referrer" /> : null}
    <p>{project.kind === 'company' ? tr('company') : tr('project')} · {project.status === 'open' ? tr('looking_for_members') : project.status === 'blocked' ? tr('under_review') : tr('recruiting_paused')}</p>
    <h1 id="project-detail-title">{project.title}</h1>
    <section><h2>{tr('about_the_project')}</h2><p>{project.description}</p></section>
    <section><h2>{tr('work_format')}</h2><p>{format}</p></section>
    <section><h2>{tr('commitment')}</h2><p>{commitment}</p></section>
    <section><h2>{tr('looking_for_roles')}</h2><p>{project.role_ids.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || tr('no_roles_listed')}</p></section>
    <section><h2>{tr('required_skills')}</h2><div className="profile-chips">{project.skills.map(({ skill_id }) => <span key={skill_id}>{skills.find(({ id }) => id === skill_id)?.name ?? tr('skill_label')}</span>)}</div></section>
    {website ? <a href={website} target="_blank" rel="noopener noreferrer">{tr('open_project_website')}</a> : null}
  </article></section>;
}
