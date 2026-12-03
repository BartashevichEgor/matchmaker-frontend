import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { createProject, getMyProject, getRoles, getSkills, updateProject, type CatalogItem, type Project, type ProjectSkill } from '../../shared/lib/api/cards-api';
import { SkillPicker } from '../../features/skills/ui/SkillPicker';
import { Accordion } from '../../shared/ui/Accordion';

export function CreateProjectPage() {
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
  const [rolesOpen, setRolesOpen] = useState(false);
  const [workFormatOpen, setWorkFormatOpen] = useState(false);
  const [visibility, setVisibility] = useState<'draft' | 'published' | 'hidden'>('draft');
  const [workFormat, setWorkFormat] = useState<'remote' | 'hybrid' | 'onsite'>('remote');
  const [state, setState] = useState<'loading' | 'ready' | 'saving' | 'error'>('loading');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading'); setError('');
    Promise.all([getMyProject(controller.signal), getRoles(controller.signal), getSkills(controller.signal)]).then(([project, roleList, skillList]) => {
      setMine(project); setRoles(roleList);
      if (project && edit) {
        setTitle(project.title); setDescription(project.description); setRoleIds(project.role_ids);
        const skillById = new Map(skillList.map((skill) => [skill.id, skill]));
        setSelectedSkills(project.skills.flatMap((skill) => {
          const catalogSkill = skillById.get(skill.skill_id);
          return catalogSkill ? [catalogSkill] : [];
        }));
        setPreservedSkills(project.skills.filter((skill) => !skillById.has(skill.skill_id)));
        setVisibility(project.visibility); setWorkFormat(project.work_format);
      }
      setState('ready');
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : 'Не удалось загрузить карточку.'); setState('error'); }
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
    if (!roleIds.length && !selectedSkills.length && !preservedSkills.length) { setState('ready'); setError('Выберите хотя бы одну роль или навык для карточки.'); return; }
    const input = { title: title.trim(), description: description.trim(), skills: [...preservedSkills, ...selectedSkills.map(({ id: skill_id }) => ({ skill_id, weight: 3 }))], role_ids: roleIds, kind: mine?.kind ?? 'project' as const, work_format: workFormat, commitment: mine?.commitment ?? 'flexible' as const, website_url: mine?.website_url ?? null, logo_url: mine?.logo_url ?? null, visibility };
    try {
      if (mine) await updateProject(mine.id, input); else await createProject(input);
      navigate('/projects', { replace: true });
    } catch (reason) {
      setState('ready');
      setError(reason instanceof ApiClientError && reason.status === 409 ? 'У аккаунта уже есть карточка проекта. Обновите страницу и отредактируйте существующую.' : reason instanceof Error ? reason.message : 'Не удалось сохранить карточку.');
    }
  };

  if (state === 'loading') return <p role="status">Загружаем форму…</p>;
  if (state === 'error') return <div role="alert"><p>{error}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button><Link to="/projects">Вернуться к проекту</Link></div>;
  if (mine && !edit) return <section className="profile-page"><h1>Карточка проекта уже создана</h1><p>{mine.title}</p><Link className="button button-secondary" to="/projects">Открыть карточку</Link><Link className="button button-primary" to="/projects/create?edit=1">Редактировать</Link></section>;
  return <section className="create-profile-page"><form className="create-profile-form" onSubmit={(event) => void submit(event)}>
    <h1>{mine ? 'Редактирование проекта' : 'Создание карточки проекта'}</h1>
    <label className="create-profile-field"><span>Название *</span><input required minLength={3} maxLength={150} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <label className="create-profile-field"><span>Описание *</span><textarea required minLength={10} maxLength={10000} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <Accordion className="create-profile-accordion" title="Формат работы" open={workFormatOpen} onToggle={() => setWorkFormatOpen((open) => !open)}>
      <fieldset className="create-profile-choice-list" aria-label="Формат работы">
        <legend>Как вам удобно работать?</legend>
        <label><input type="radio" name="project-work-format" value="remote" checked={workFormat === 'remote'} onChange={() => setWorkFormat('remote')} /> Удалённо</label>
        <label><input type="radio" name="project-work-format" value="hybrid" checked={workFormat === 'hybrid'} onChange={() => setWorkFormat('hybrid')} /> Гибрид</label>
        <label><input type="radio" name="project-work-format" value="onsite" checked={workFormat === 'onsite'} onChange={() => setWorkFormat('onsite')} /> В офисе</label>
      </fieldset>
    </Accordion>
    <label className="create-profile-field"><span>Публикация</span><select value={visibility} onChange={(event) => setVisibility(event.target.value as typeof visibility)}><option value="draft">Черновик</option><option value="published">Опубликован</option><option value="hidden">Скрыт</option></select></label>
    <Accordion className="create-profile-accordion" title="Ищем роли" open={rolesOpen} onToggle={() => setRolesOpen((open) => !open)}>
      <fieldset className="create-profile-choice-list" aria-label="Ищем роли">
        <legend>Какие специалисты нужны?</legend>
        {roles.map((role) => <label key={role.id}><input type="checkbox" checked={roleIds.includes(role.id)} onChange={() => setRoleIds((ids) => ids.includes(role.id) ? ids.filter((id) => id !== role.id) : [...ids, role.id])} /> {role.name}</label>)}
      </fieldset>
    </Accordion>
    <div className="create-profile-field"><span>Требуемые навыки проекта</span><small>Укажите технологии и навыки, которые понадобятся участнику команды.</small><SkillPicker value={selectedSkills} onChange={updateSelectedSkills} multiple label="Поиск и добавление требуемых навыков" allowCreate />{preservedSkills.length ? <small>Ранее сохранённые навыки тоже будут сохранены.</small> : null}</div>
    {error ? <p role="alert">{error}</p> : null}
    <button className="button button-primary" type="submit" disabled={state === 'saving'}>{state === 'saving' ? 'Сохраняем…' : 'Сохранить проект'}</button>
  </form></section>;
}
