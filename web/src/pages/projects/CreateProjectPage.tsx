import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { createProject, getMyProject, getRole, getRoles, getSkills, updateProject, type CatalogItem, type Project, type ProjectSkill } from '../../shared/lib/api/cards-api';
import { SkillPicker } from '../../features/skills/ui/SkillPicker';
import { RolePicker } from '../../features/roles/ui/RolePicker';
import { Accordion } from '../../shared/ui/Accordion';

export function CreateProjectPage() {
  useLocale();
  const [search] = useSearchParams();
  const edit = search.get('edit') === '1';
  const navigate = useNavigate();
  const [mine, setMine] = useState<Project | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<CatalogItem[]>([]);
  const [preservedSkills, setPreservedSkills] = useState<ProjectSkill[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [roleIds, setRoleIds] = useState<number[]>([]);
  const [workFormatOpen, setWorkFormatOpen] = useState(false);
  const [workFormat, setWorkFormat] = useState<'remote' | 'hybrid' | 'onsite'>('remote');
  const [state, setState] = useState<'loading' | 'ready' | 'saving' | 'error'>('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading'); setError('');
    Promise.all([getMyProject(controller.signal), getRoles(controller.signal), getSkills(controller.signal)]).then(async ([project, roleList, skillList]) => {
      let allRoleItems = roleList;
      if (project) {
        const missingIds = project.role_ids.filter((id) => !roleList.some((role) => role.id === id));
        const hydrated = await Promise.all(missingIds.map((id) => getRole(id, controller.signal).catch(() => null)));
        allRoleItems = [...roleList, ...hydrated.filter((role): role is CatalogItem => role !== null)];
      }
      setMine(project); setRoles(allRoleItems);
      if (project && edit) {
        setTitle(project.title); setDescription(project.description); setRoleIds(project.role_ids);
        const skillById = new Map(skillList.map((skill) => [skill.id, skill]));
        setSelectedSkills(project.skills.flatMap((skill) => {
          const catalogSkill = skillById.get(skill.skill_id);
          return catalogSkill ? [catalogSkill] : [];
        }));
        setPreservedSkills(project.skills.filter((skill) => !skillById.has(skill.skill_id)));
        setWorkFormat(project.work_format);
      }
      setState('ready');
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : tr('could_not_load_card')); setState('error'); }
    });
    return () => controller.abort();
  }, [edit, retry]);

  const updateSelectedSkills = (nextSkills: CatalogItem[]) => {
    const selectedIds = new Set(nextSkills.map((skill) => skill.id));
    setSelectedSkills(nextSkills);
    setPreservedSkills((current) => current.filter((skill) => !selectedIds.has(skill.skill_id)));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setState('saving'); setError('');
    if (!roleIds.length && !selectedSkills.length && !preservedSkills.length) { setState('ready'); setError(tr('select_at_least_one_role_or_skill_for_the_card')); return; }
    const input = { title: title.trim(), description: description.trim(), skills: [...preservedSkills, ...selectedSkills.map(({ id: skill_id }) => ({ skill_id, weight: 3 }))], role_ids: roleIds, kind: mine?.kind ?? 'project' as const, work_format: workFormat, commitment: mine?.commitment ?? 'flexible' as const, website_url: mine?.website_url ?? null, logo_url: mine?.logo_url ?? null, visibility: 'published' as const };
    try {
      if (mine) await updateProject(mine.id, input); else await createProject(input);
      navigate('/projects', { replace: true });
    } catch (reason) {
      setState('ready');
      setError(reason instanceof ApiClientError && reason.status === 409 ? tr('this_account_already_has_a_project_card_refresh_the_page_and_edit') : reason instanceof Error ? reason.message : tr('could_not_save_the_card'));
    }
  };

  if (state === 'loading') return <p role="status">{tr('loading_form')}</p>;
  if (state === 'error') return <div role="alert"><p>{localizeMessage(error)}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>{tr('retry')}</button><Link to="/projects">{tr('back_to_project')}</Link></div>;
  if (mine && !edit) return <section className="profile-page"><h1>{tr('project_card_already_created')}</h1><p>{mine.title}</p><Link className="button button-secondary" to="/projects">{tr('open_card')}</Link><Link className="button button-primary" to="/projects/create?edit=1">{tr('edit')}</Link></section>;
  return <section className="create-profile-page"><form className="create-profile-form" onSubmit={(event) => void submit(event)}>
    <h1>{mine ? tr('edit_project_title') : tr('create_project_card')}</h1>
    <label className="create-profile-field"><span>{tr('name')}</span><input required minLength={3} maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <label className="create-profile-field"><span>{tr('description')}</span><textarea required minLength={10} maxLength={10000} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <Accordion className="create-profile-accordion" title={tr('work_format')} open={workFormatOpen} onToggle={() => setWorkFormatOpen((open) => !open)}>
      <fieldset className="create-profile-choice-list" aria-label={tr('work_format')}>
        <legend>{tr('how_do_you_prefer_to_work')}</legend>
        <label><input type="radio" name="project-work-format" value="remote" checked={workFormat === 'remote'} onChange={() => setWorkFormat('remote')} /> {tr('remote')}</label>
        <label><input type="radio" name="project-work-format" value="hybrid" checked={workFormat === 'hybrid'} onChange={() => setWorkFormat('hybrid')} /> {tr('hybrid')}</label>
        <label><input type="radio" name="project-work-format" value="onsite" checked={workFormat === 'onsite'} onChange={() => setWorkFormat('onsite')} /> {tr('on_site')}</label>
      </fieldset>
    </Accordion>
    <div className="create-profile-field"><RolePicker value={roles.filter((role) => roleIds.includes(role.id))} onChange={(items) => {
      for (const role of items) setRoles((current) => current.some((item) => item.id === role.id) ? current : [...current, role]);
      setRoleIds(items.map((role) => role.id));
    }} multiple label={tr('looking_for_roles')} allowCreate /></div>
    <div className="create-profile-field"><span>{tr('required_project_skills')}</span><small>{tr('specify_the_technologies_and_skills_a_team_member_will_need')}</small><SkillPicker value={selectedSkills} onChange={updateSelectedSkills} multiple label={tr('search_and_add_required_skills')} allowCreate />{preservedSkills.length ? <small>{tr('saved_project_skills_kept')}</small> : null}</div>
    {error ? <p role="alert">{localizeMessage(error)}</p> : null}
    <button className="button button-primary create-project-submit" type="submit" disabled={state === 'saving'}>{state === 'saving' ? tr('saving') : tr('save_project')}</button>
  </form></section>;
}
