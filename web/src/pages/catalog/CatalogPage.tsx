import { useEffect, useState } from 'react';
import { Accordion } from '../../shared/ui/Accordion';
import { ApiClientError } from '../../shared/lib/api-client';
import { getProfiles, getProjects, getRoles, getSkills, type CatalogItem, type Project, type PublicProfile } from '../../shared/lib/api/cards-api';
import { getOnboarding, type Onboarding } from '../../shared/lib/api/onboarding-api';
import { getFavorites, removeFavorite, saveFavorite } from '../../shared/lib/api/favorites-api';
import { safeGitHubUrl } from '../../shared/lib/safe-url';

type CatalogMode = 'profiles' | 'projects';
const PAGE_SIZE = 20;

function BookmarkIcon({ filled = false }: { filled?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="catalog-bookmark-icon"><path className={filled ? 'is-filled' : ''} d="M7 4.75A1.75 1.75 0 0 1 8.75 3h6.5A1.75 1.75 0 0 1 17 4.75V21l-5-3-5 3V4.75Z" /></svg>;
}

function CardBookmark({ kind, id, saved, disabled = false, onChange }: { kind: 'profile' | 'project'; id: number; saved: boolean; disabled?: boolean; onChange: (id: number, value: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toggle = async () => {
    setBusy(true); setError('');
    try {
      if (saved) await removeFavorite(kind, id); else await saveFavorite(kind, id);
      onChange(id, !saved);
    } catch (reason) {
      setError(reason instanceof ApiClientError ? reason.message : 'Не удалось обновить избранное.');
    } finally { setBusy(false); }
  };
  return <>
    <button className={`catalog-card__bookmark${saved ? ' is-saved' : ''}`} type="button" aria-label={disabled ? 'Загружаем избранное' : saved ? 'Убрать из избранного' : 'Сохранить в избранное'} aria-pressed={disabled ? undefined : saved} disabled={busy || disabled} onClick={() => void toggle()}><BookmarkIcon filled={saved} /></button>
    {error ? <span role="alert" className="catalog-card__error">{error}</span> : null}
  </>;
}

export function CatalogPage() {
  const [onboarding, setOnboarding] = useState<Onboarding | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skills, setSkills] = useState<CatalogItem[]>([]);
  const [mode, setMode] = useState<CatalogMode>('projects');
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [savedProfiles, setSavedProfiles] = useState<number[]>([]);
  const [savedProjects, setSavedProjects] = useState<number[]>([]);
  const [favoritesState, setFavoritesState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [favoritesError, setFavoritesError] = useState('');
  const [favoritesRequest, setFavoritesRequest] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [roleId, setRoleId] = useState('');
  const [skillId, setSkillId] = useState('');
  const [workFormat, setWorkFormat] = useState<'' | 'remote' | 'hybrid' | 'onsite'>('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [roleFilterOpen, setRoleFilterOpen] = useState(false);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getOnboarding(controller.signal), getRoles(controller.signal), getSkills(controller.signal)])
      .then(([setup, roleItems, skillItems]) => {
        setOnboarding(setup); setRoles(roleItems); setSkills(skillItems);
        setMode(setup.mode === 'developer' ? 'projects' : 'profiles');
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : 'Не удалось загрузить каталог.'); setState('error'); }
      });
    return () => controller.abort();
  }, []);

  const canBrowseProfiles = !!onboarding?.project.complete;
  const canBrowseProjects = !!onboarding?.profile.complete;
  const showSwitcher = canBrowseProfiles && canBrowseProjects;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(searchInput);
      setOffset(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!onboarding) return;
    if ((mode === 'profiles' && !canBrowseProfiles) || (mode === 'projects' && !canBrowseProjects)) return;
    const controller = new AbortController();
    setFavoritesState('loading'); setFavoritesError('');
    const loadIds = async () => {
      const ids: number[] = [];
      for (let offset = 0; ; offset += 100) {
        if (mode === 'projects') {
          const page = await getFavorites('project', offset, 100, controller.signal);
          ids.push(...page.map((item) => item.id));
          if (page.length < 100) break;
        } else {
          const page = await getFavorites('profile', offset, 100, controller.signal);
          ids.push(...page.map((item) => item.user_id));
          if (page.length < 100) break;
        }
      }
      return ids;
    };
    loadIds().then((ids) => {
      if (mode === 'projects') setSavedProjects(ids); else setSavedProfiles(ids);
      setFavoritesState('ready');
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setFavoritesError(reason instanceof Error ? reason.message : 'Не удалось загрузить избранное.');
        setFavoritesState('error');
      }
    });
    return () => controller.abort();
  }, [onboarding, mode, canBrowseProfiles, canBrowseProjects, favoritesRequest]);

  useEffect(() => {
    if (!onboarding) return;
    if ((mode === 'profiles' && !canBrowseProfiles) || (mode === 'projects' && !canBrowseProjects)) return;
    const controller = new AbortController();
    setState('loading'); setError('');
    const filters = { q: query, role_id: roleId ? Number(roleId) : undefined, skill_id: skillId ? Number(skillId) : undefined, work_format: workFormat || undefined, offset, limit: PAGE_SIZE };
    const load = mode === 'projects' ? getProjects(filters, controller.signal) : getProfiles(filters, controller.signal);
    load.then((cards) => {
      if (mode === 'projects') setProjects(cards as Project[]);
      else setProfiles(cards as PublicProfile[]);
      setHasMore(cards.length === PAGE_SIZE); setState('ready');
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : 'Не удалось загрузить каталог.'); setState('error'); }
    });
    return () => controller.abort();
  }, [onboarding, mode, canBrowseProfiles, canBrowseProjects, offset, query, roleId, skillId, workFormat, request]);

  const setSaved = (kind: 'profile' | 'project', id: number, value: boolean) => {
    const update = (items: number[]) => value ? [...new Set([...items, id])] : items.filter((item) => item !== id);
    if (kind === 'profile') setSavedProfiles(update); else setSavedProjects(update);
  };
  const applyFilter = (update: () => void) => { update(); setOffset(0); };

  if (!onboarding && state === 'loading') return <p role="status">Загружаем каталог…</p>;
  return <section className="catalog-page" aria-labelledby="catalog-title">
    <div className="catalog-page__heading"><h1 id="catalog-title">{mode === 'projects' ? 'Найти проект' : 'Найти специалистов'}</h1><button className="catalog-page__filter-icon" type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>Фильтры</button></div>
    {showSwitcher ? <div className="catalog-switcher" role="tablist" aria-label="Тип каталога">
      <button type="button" role="tab" aria-selected={mode === 'projects'} onClick={() => { setMode('projects'); setOffset(0); }}>Проекты</button>
      <button type="button" role="tab" aria-selected={mode === 'profiles'} onClick={() => { setMode('profiles'); setOffset(0); }}>Специалисты</button>
    </div> : null}
    <div className="catalog-layout">
      <aside className={`catalog-filter${filtersOpen ? ' catalog-filter--mobile-open' : ''}`} aria-label="Фильтры каталога">
        <h2>Фильтры</h2>
        <label className="catalog-filter__field"><span>Поиск</span><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} maxLength={100} /></label>
        <Accordion className="catalog-filter__collapse" title="Роль" open={roleFilterOpen} onToggle={() => setRoleFilterOpen((open) => !open)}><select aria-label="Роль" value={roleId} onChange={(event) => applyFilter(() => setRoleId(event.target.value))}><option value="">Любая роль</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></Accordion>
        <label className="catalog-filter__field"><span>Навык</span><select aria-label="Навык" value={skillId} onChange={(event) => applyFilter(() => setSkillId(event.target.value))}><option value="">Любой навык</option>{skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.name}</option>)}</select></label>
        <label className="catalog-filter__field"><span>Формат работы</span><select value={workFormat} onChange={(event) => applyFilter(() => setWorkFormat(event.target.value as typeof workFormat))}><option value="">Любой</option><option value="remote">Удалённо</option><option value="hybrid">Гибрид</option><option value="onsite">В офисе</option></select></label>
      </aside>
      <div className="catalog-results"><h2>Подходят тебе</h2>
        {favoritesState === 'error' ? <div role="alert"><p>Не удалось загрузить состояние избранного: {favoritesError}</p><button className="button button-primary" type="button" onClick={() => setFavoritesRequest((value) => value + 1)}>Повторить</button></div> : null}
        {state === 'loading' ? <p role="status">Загружаем каталог…</p> : null}
        {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" type="button" onClick={() => setRequest((value) => value + 1)}>Повторить</button></div> : null}
        {state === 'ready' && mode === 'projects' && projects.length === 0 ? <p>В каталоге пока нет проектов.</p> : null}
        {state === 'ready' && mode === 'profiles' && profiles.length === 0 ? <p>По выбранным фильтрам специалистов нет.</p> : null}
        {mode === 'projects' && projects.map((project) => <ProjectCard key={project.id} project={project} roles={roles} skills={skills} saved={savedProjects.includes(project.id)} favoritesLoading={favoritesState !== 'ready'} onFavorite={(value) => setSaved('project', project.id, value)} />)}
        {mode === 'profiles' && profiles.map((profile) => <ProfileCard key={profile.user_id} profile={profile} roles={roles} skills={skills} saved={savedProfiles.includes(profile.user_id)} favoritesLoading={favoritesState !== 'ready'} onFavorite={(value) => setSaved('profile', profile.user_id, value)} />)}
        {state === 'ready' && offset > 0 ? <button className="button button-secondary" type="button" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Назад</button> : null}
        {state === 'ready' && hasMore ? <button className="button button-primary" type="button" onClick={() => setOffset(offset + PAGE_SIZE)}>Ещё</button> : null}
      </div>
    </div>
  </section>;
}

function ProjectCard({ project, roles, skills, saved, favoritesLoading, onFavorite }: { project: Project; roles: CatalogItem[]; skills: CatalogItem[]; saved: boolean; favoritesLoading: boolean; onFavorite: (value: boolean) => void }) {
  return <article className="catalog-card catalog-card--project"><div className="catalog-card__cover catalog-card__cover--project"><strong>{project.title}</strong><span>{project.status === 'open' ? 'Открыт для участников' : project.status}</span></div>
    <div className="catalog-card__title-row"><h3>{project.title}</h3><CardBookmark kind="project" id={project.id} saved={saved} disabled={favoritesLoading} onChange={(_, value) => onFavorite(value)} /></div>
    <p className="catalog-card__role">{project.role_ids.length ? `Роли: ${project.role_ids.map((id) => roles.find((role) => role.id === id)?.name ?? '').filter(Boolean).join(', ')}` : 'Ищем участников в команду'}</p>
    <div className="catalog-card__chips">{project.skills.map((skill) => <span key={skill.skill_id}>{skills.find((item) => item.id === skill.skill_id)?.name ?? 'Навык'}</span>)}</div>
    <p className="catalog-card__description">{project.description}</p>
  </article>;
}

function ProfileCard({ profile, roles, skills, saved, favoritesLoading, onFavorite }: { profile: PublicProfile; roles: CatalogItem[]; skills: CatalogItem[]; saved: boolean; favoritesLoading: boolean; onFavorite: (value: boolean) => void }) {
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || `@${profile.username}`;
  const githubUrl = safeGitHubUrl(profile.github_url);
  return <article className="catalog-card catalog-card--specialist"><div className="catalog-card__cover catalog-card__cover--portrait"><span className="catalog-card__initials">{name.slice(0, 2).toUpperCase()}</span></div>
    <div className="catalog-card__title-row"><h3>{name}</h3><CardBookmark kind="profile" id={profile.user_id} saved={saved} disabled={favoritesLoading} onChange={(_, value) => onFavorite(value)} /></div>
    <p className="catalog-card__role">{roles.find((role) => role.id === profile.role_id)?.name ?? 'Специалист'}</p>
    <div className="catalog-card__chips">{profile.skills.map((skill) => <span key={skill.skill_id}>{skills.find((item) => item.id === skill.skill_id)?.name ?? 'Навык'}</span>)}</div>
    <p className="catalog-card__description">{profile.bio}</p>
    {profile.experience ? <p><strong>Опыт:</strong> {profile.experience}</p> : null}
    {githubUrl ? <a href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a> : null}
  </article>;
}
