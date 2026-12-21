import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { getMyProject, getProfile, getRole, getRoles, getSkills, setProjectStatus, type CatalogItem, type Profile, type Project } from '../../shared/lib/api/cards-api';
import { safeHttpsUrl, safeProjectLogoUrl } from '../../shared/lib/safe-url';
import { getOwnProfilePhoto } from '../../shared/lib/api/profile-photo-api';
import { OwnerProfileHeader } from '../../entities/profile/ui/OwnerProfileHeader';

export function ProjectsPage() {
  useLocale();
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
      .catch((reason: unknown) => { if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : tr('could_not_load_the_project_card')); setState('error'); } });
    return () => controller.abort();
  }, [retry]);
  async function changeStatus(status: 'open' | 'closed') {
    if (!project || statusPending) return;
    setStatusPending(true);
    setStatusError('');
    try {
      setProject(await setProjectStatus(project.id, status));
    } catch (reason) {
      setStatusError(reason instanceof Error ? reason.message : tr('could_not_change_the_project_status'));
    } finally {
      setStatusPending(false);
    }
  }
  const website = project ? safeHttpsUrl(project.website_url) : null;
  const logo = project ? safeProjectLogoUrl(project.logo_url) : null;
  const isOwner = Boolean(project && user && String(project.owner_id) === user.id);
  return <section className="profile-page" aria-labelledby="projects-title"><h1 id="projects-title">{tr('my_project')}</h1>
    {state === 'loading' ? <p role="status">{tr('loading_card')}</p> : null}
    {state === 'error' ? <div role="alert"><p>{localizeMessage(error)}</p><button className="button button-primary" onClick={() => setRetry((value) => value + 1)}>{tr('retry')}</button></div> : null}
    {state === 'ready' && !project ? <><p>{tr('add_a_project_card_to_find_developers')}</p><Link className="button button-primary" to="/projects/create">{tr('create_project_card_action')}</Link></> : null}
    {project ? <article className="profile-card profile-card--detail">
      {isOwner && profile ? <OwnerProfileHeader profile={profile} roles={roles} activeMode="project" photoUrl={photoUrl ?? null} projectEditAllowed={project.status !== 'blocked'} /> : null}
      {logo ? <img className="project-detail__logo" src={logo} alt={tr('logo_for', { v0: project.title })} referrerPolicy="no-referrer" /> : null}
      <p>{project.kind === 'company' ? tr('company') : tr('project')} · {project.work_format === 'remote' ? tr('remote') : project.work_format === 'hybrid' ? tr('hybrid') : tr('on_site')}</p>
      <h2>{project.title}</h2>
      <div className="profile-details project-details">
        <section><h2>{tr('about_the_project')}</h2><p>{project.description}</p></section>
        <section><h2>{tr('looking_for_roles')}</h2><p>{project.role_ids.map((id) => roles.find((role) => role.id === id)?.name).filter(Boolean).join(', ') || tr('no_roles_listed')}</p></section>
        <section><h2>{tr('required_skills')}</h2><div className="profile-chips">{project.skills.map((item) => <span key={item.skill_id}>{skills.find((skill) => skill.id === item.skill_id)?.name ?? tr('skill_label')}</span>)}</div></section>
        <section><h2>{tr('commitment')}</h2><p>{project.commitment === 'full_time' ? tr('full_time') : project.commitment === 'part_time' ? tr('part_time') : tr('flexible_schedule')}</p></section>
        {website ? <section><h2>{tr('website')}</h2><p><a href={website} target="_blank" rel="noopener noreferrer">{website}</a></p></section> : null}
      </div>
      {user && String(project.owner_id) === user.id ? project.status === 'blocked' ? <p role="status">{tr('moderation_paused_this_card_contact_support_if_you_think_this_is')}</p>
        : project.visibility !== 'published' ? <div role="status"><p>{tr('this_card_is_unpublished_edit_and_save_it_to_publish')}</p><Link className="button button-secondary" to="/projects/create?edit=1">{tr('edit_and_publish')}</Link></div>
          : <div className="project-status-actions" aria-label={tr('project_status')}><p role="status">{project.status === 'open' ? tr('the_card_is_active_and_visible_in_the_catalog') : tr('the_card_is_inactive_and_hidden_from_the_catalog')}</p>
            <button className={`button project-status-action ${project.status === 'open' ? 'project-status-action--deactivate' : 'project-status-action--activate'}`} type="button" disabled={statusPending} onClick={() => void changeStatus(project.status === 'open' ? 'closed' : 'open')}>{statusPending ? tr('updating') : project.status === 'open' ? tr('deactivate_project_card') : tr('activate_project_card')}</button>
          </div> : null}
      {statusError ? <p role="alert">{localizeMessage(statusError)}</p> : null}
    </article> : null}
  </section>;
}
