import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Accordion } from '../../shared/ui/Accordion';
import { ApiClientError } from '../../shared/lib/api-client';
import { getMyProject, getProfiles, getProjects, getRecommendedCandidates, getRecommendedProjects, getRoles, getSkills, type CatalogItem, type Project, type PublicProfile } from '../../shared/lib/api/cards-api';
import { getOnboarding, type Onboarding } from '../../shared/lib/api/onboarding-api';
import { getFavorites, removeFavorite, saveFavorite } from '../../shared/lib/api/favorites-api';
import { NOTIFICATIONS_UPDATED_EVENT, swipeDeveloperToProject, swipeProjectToDeveloper, type MatchRead, type SwipeDecision } from '../../shared/lib/api/matching-api';
import { safeGitHubUrl } from '../../shared/lib/safe-url';
import { publicProfilePhotoUrl } from '../../shared/lib/api/profile-photo-api';
import { ProfileAvatar } from '../../entities/profile/ui/ProfileAvatar';
import { SkillPicker } from '../../features/skills/ui/SkillPicker';
import { SegmentedTabs } from '../../shared/ui/SegmentedTabs';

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

function SwipeActions({ kind, name, disabled, busy, onSwipe }: { kind: 'profile' | 'project'; name: string; disabled: boolean; busy: boolean; onSwipe: (decision: SwipeDecision) => void }) {
  return <div className="catalog-card__actions">
    <button className="catalog-card__action" type="button" aria-label={`Пропустить ${kind === 'project' ? 'проект' : 'профиль'} ${name}`} disabled={disabled || busy} onClick={() => onSwipe('pass')}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="catalog-action-icon"><path d="m6 6 12 12M18 6 6 18" /></svg>
    </button>
    <button className="catalog-card__action catalog-card__action--like" type="button" aria-label={`Нравится ${kind === 'project' ? 'проект' : 'профиль'} ${name}`} aria-busy={busy} disabled={disabled || busy} onClick={() => onSwipe('like')}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="catalog-action-icon"><path d="M20.25 8.5c0 5.25-8.25 10-8.25 10S3.75 13.75 3.75 8.5A4.25 4.25 0 0 1 12 6.8a4.25 4.25 0 0 1 8.25 1.7Z" /></svg>
    </button>
  </div>;
}

export function CatalogPage() {
  const navigate = useNavigate();
  const [onboarding, setOnboarding] = useState<Onboarding | null>(null);
  const [roles, setRoles] = useState<CatalogItem[]>([]);
  const [skills, setSkills] = useState<CatalogItem[]>([]);
  const [mode, setMode] = useState<CatalogMode>('projects');
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [myProject, setMyProject] = useState<Project | null>(null);
  const [projectContextState, setProjectContextState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [projectContextError, setProjectContextError] = useState('');
  const [projectContextRequest, setProjectContextRequest] = useState(0);
  const [savedProfiles, setSavedProfiles] = useState<number[]>([]);
  const [savedProjects, setSavedProjects] = useState<number[]>([]);
  const [favoritesState, setFavoritesState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [favoritesError, setFavoritesError] = useState('');
  const [favoritesRequest, setFavoritesRequest] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [roleId, setRoleId] = useState('');
  const [selectedSkill, setSelectedSkill] = useState<CatalogItem | null>(null);
  const [workFormat, setWorkFormat] = useState<'' | 'remote' | 'hybrid' | 'onsite'>('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [roleFilterOpen, setRoleFilterOpen] = useState(false);
  const [workFormatFilterOpen, setWorkFormatFilterOpen] = useState(false);
  const [request, setRequest] = useState(0);
  const [pendingSwipeKey, setPendingSwipeKey] = useState('');
  const [swipeError, setSwipeError] = useState('');
  const [actedCards, setActedCards] = useState<Set<string>>(() => new Set());
  const [matchNotice, setMatchNotice] = useState<MatchRead | null>(null);
  const shownMatchIds = useRef(new Set<number>());

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getOnboarding(controller.signal), getRoles(controller.signal), getSkills(controller.signal)])
      .then(([setup, roleItems, skillItems]) => {
        setOnboarding(setup); setRoles(roleItems); setSkills(skillItems);
        const initialMode = setup.mode === 'developer' ? 'projects' : 'profiles';
        setMode(initialMode);
        setProjectContextState(initialMode === 'profiles' ? 'loading' : 'ready');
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
    if (!onboarding || mode !== 'profiles') {
      setMyProject(null);
      setProjectContextState('ready');
      setProjectContextError('');
      return;
    }
    const controller = new AbortController();
    setProjectContextState('loading');
    setProjectContextError('');
    getMyProject(controller.signal).then((project) => {
      setMyProject(project);
      setProjectContextState('ready');
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setProjectContextError(reason instanceof ApiClientError ? reason.message : 'Не удалось проверить карточку проекта.');
        setProjectContextState('error');
      }
    });
    return () => controller.abort();
  }, [onboarding, mode, projectContextRequest]);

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
    if (mode === 'profiles' && projectContextState === 'loading') return;
    const controller = new AbortController();
    setState('loading'); setError('');
    const filters = { role_id: roleId ? Number(roleId) : undefined, skill_id: selectedSkill?.id, work_format: workFormat || undefined, offset, limit: PAGE_SIZE };
    const load: Promise<Project[] | PublicProfile[]> = mode === 'projects'
      ? getRecommendedProjects(filters, controller.signal).then((page) => page.map(({ project }) => project))
      : myProject?.status === 'open' && myProject.visibility === 'published'
        ? getRecommendedCandidates(myProject.id, filters, controller.signal).then((page) => page.map(({ profile }) => profile))
        : getProfiles(filters, controller.signal);
    load.then((cards) => {
      if (mode === 'projects') setProjects(cards as Project[]);
      else setProfiles(cards as PublicProfile[]);
      setHasMore(cards.length === PAGE_SIZE); setState('ready');
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) { setError(reason instanceof Error ? reason.message : 'Не удалось загрузить каталог.'); setState('error'); }
    });
    return () => controller.abort();
  }, [onboarding, mode, canBrowseProfiles, canBrowseProjects, projectContextState, myProject, offset, roleId, selectedSkill, workFormat, request]);

  const setSaved = (kind: 'profile' | 'project', id: number, value: boolean) => {
    const update = (items: number[]) => value ? [...new Set([...items, id])] : items.filter((item) => item !== id);
    if (kind === 'profile') setSavedProfiles(update); else setSavedProjects(update);
  };
  const applyFilter = (update: () => void) => { setState('loading'); setOffset(0); update(); };

  const swipe = async (kind: 'profile' | 'project', id: number, decision: SwipeDecision) => {
    const key = `${kind}:${id}`;
    setPendingSwipeKey(key);
    setSwipeError('');
    try {
      let result: Awaited<ReturnType<typeof swipeDeveloperToProject>>;
      if (kind === 'project') result = await swipeDeveloperToProject(id, decision);
      else if (myProject) result = await swipeProjectToDeveloper(myProject.id, id, decision);
      else throw new ApiClientError(409, 'Добавьте карточку проекта, чтобы оценивать специалистов.');
      setActedCards((current) => new Set(current).add(key));
      if (result.match && !shownMatchIds.current.has(result.match.id)) {
        shownMatchIds.current.add(result.match.id);
        setMatchNotice(result.match);
        window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
      }
      // The acted ID is skipped in the current page; pagination advances only when that page is exhausted.
    } catch (reason) {
      const status = reason instanceof ApiClientError ? reason.status : 0;
      if (status === 401) {
        navigate('/login', { replace: true });
        return;
      }
      setSwipeError(status === 403 ? 'У вас нет доступа к этому действию.'
        : status === 409 ? 'Карточка проекта больше не принимает отклики или действие уже завершено.'
          : status === 422 ? 'Эту карточку нельзя оценить из текущего аккаунта.'
            : status === 429 ? 'Слишком много действий. Попробуйте чуть позже.'
              : reason instanceof ApiClientError ? reason.message : 'Не удалось отправить действие. Попробуйте ещё раз.');
    } finally {
      setPendingSwipeKey('');
    }
  };

  const projectActionDisabled = projectContextState !== 'ready' || !myProject || myProject.status !== 'open' || myProject.visibility !== 'published';
  const visibleProjects = projects.filter((project) => !actedCards.has(`project:${project.id}`));
  const visibleProfiles = profiles.filter((profile) => !actedCards.has(`profile:${profile.user_id}`));
  const currentProject = visibleProjects[0];
  const currentProfile = visibleProfiles[0];

  useEffect(() => {
    if (state !== 'ready' || !hasMore) return;
    const hasUnseen = mode === 'projects' ? currentProject !== undefined : currentProfile !== undefined;
    if (!hasUnseen) {
      setState('loading');
      setOffset((current) => current + PAGE_SIZE);
    }
  }, [state, hasMore, mode, currentProject, currentProfile]);

  if (!onboarding && state === 'loading') return <p role="status">Загружаем каталог…</p>;
  return <section className="catalog-page" aria-labelledby="catalog-title">
    <div className="catalog-page__heading"><h1 id="catalog-title">{mode === 'projects' ? 'Найти проект' : 'Найти специалистов'}</h1><button className="catalog-page__filter-icon" type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>Фильтры</button></div>
    {showSwitcher ? <SegmentedTabs items={[{ value: 'projects', label: 'Проекты' }, { value: 'profiles', label: 'Специалисты' }]} value={mode} ariaLabel="Тип каталога" onChange={(nextMode) => { if (nextMode === mode) return; setState('loading'); setMode(nextMode); setProjectContextState(nextMode === 'profiles' ? 'loading' : 'ready'); setOffset(0); }} /> : null}
    <div className="catalog-layout">
      <aside className={`catalog-filter${filtersOpen ? ' catalog-filter--mobile-open' : ''}`} aria-label="Фильтры каталога">
        <h2>Фильтры</h2>
        <Accordion className="catalog-filter__collapse" title="Роль" open={roleFilterOpen} onToggle={() => setRoleFilterOpen((open) => !open)}><select aria-label="Роль" value={roleId} onChange={(event) => applyFilter(() => setRoleId(event.target.value))}><option value="">Любая роль</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></Accordion>
        <div className="catalog-filter__field"><SkillPicker value={selectedSkill ? [selectedSkill] : []} onChange={(items) => applyFilter(() => {
          const nextSkill = items[0] ?? null;
          setSelectedSkill(nextSkill);
          if (nextSkill) setSkills((current) => current.some((skill) => skill.id === nextSkill.id) ? current : [...current, nextSkill]);
        })} multiple={false} label="Навык" allowCreate={false} /></div>
        <Accordion className="catalog-filter__collapse" title="Формат работы" open={workFormatFilterOpen} onToggle={() => setWorkFormatFilterOpen((open) => !open)}>
          <label className="catalog-filter__field"><span>Формат работы</span><select aria-label="Формат работы" value={workFormat} onChange={(event) => applyFilter(() => setWorkFormat(event.target.value as typeof workFormat))}><option value="">Любой</option><option value="remote">Удалённо</option><option value="hybrid">Гибрид</option><option value="onsite">В офисе</option></select></label>
        </Accordion>
      </aside>
      <div className="catalog-results"><h2>Подходят тебе</h2>
        {matchNotice ? <div className="catalog-match-notice" role="status"><p>Взаимная симпатия с «{matchNotice.project.title}».</p><Link to="/matches">Перейти к мэтчам</Link><button type="button" aria-label="Закрыть уведомление о мэтче" onClick={() => setMatchNotice(null)}>Закрыть</button></div> : null}
        {swipeError ? <p role="alert">{swipeError}</p> : null}
        {mode === 'profiles' && projectContextState === 'error' ? <div role="alert"><p>{projectContextError}</p><button className="button button-primary" type="button" onClick={() => setProjectContextRequest((value) => value + 1)}>Повторить</button></div> : null}
        {mode === 'profiles' && projectContextState === 'ready' && !myProject ? <p role="status">Добавьте карточку проекта, чтобы оценивать специалистов.</p> : null}
        {mode === 'profiles' && myProject && (myProject.status !== 'open' || myProject.visibility !== 'published') ? <p role="status">Откройте и опубликуйте карточку проекта, чтобы оценивать специалистов.</p> : null}
        {favoritesState === 'error' ? <div role="alert"><p>Не удалось загрузить состояние избранного: {favoritesError}</p><button className="button button-primary" type="button" onClick={() => setFavoritesRequest((value) => value + 1)}>Повторить</button></div> : null}
        {state === 'loading' ? <p role="status">Загружаем каталог…</p> : null}
        {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" type="button" onClick={() => setRequest((value) => value + 1)}>Повторить</button></div> : null}
        {state === 'ready' && mode === 'projects' && !currentProject ? <p>{offset === 0 ? 'В каталоге пока нет проектов.' : 'По выбранным фильтрам больше нет проектов.'}</p> : null}
        {state === 'ready' && mode === 'profiles' && !currentProfile ? <p>{offset === 0 ? 'По выбранным фильтрам специалистов нет.' : 'По выбранным фильтрам больше нет специалистов.'}</p> : null}
        {state === 'ready' && mode === 'projects' && currentProject ? <ProjectCard key={currentProject.id} project={currentProject} roles={roles} skills={skills} saved={savedProjects.includes(currentProject.id)} favoritesLoading={favoritesState !== 'ready'} swipeBusy={pendingSwipeKey === `project:${currentProject.id}`} swipeDisabled={currentProject.status !== 'open' || currentProject.visibility !== 'published' || Boolean(pendingSwipeKey)} onSwipe={(decision) => void swipe('project', currentProject.id, decision)} onFavorite={(value) => setSaved('project', currentProject.id, value)} /> : null}
        {state === 'ready' && mode === 'profiles' && currentProfile ? <ProfileCard key={currentProfile.user_id} profile={currentProfile} roles={roles} skills={skills} saved={savedProfiles.includes(currentProfile.user_id)} favoritesLoading={favoritesState !== 'ready'} swipeBusy={pendingSwipeKey === `profile:${currentProfile.user_id}`} swipeDisabled={projectActionDisabled || Boolean(pendingSwipeKey)} onSwipe={(decision) => void swipe('profile', currentProfile.user_id, decision)} onFavorite={(value) => setSaved('profile', currentProfile.user_id, value)} /> : null}
      </div>
    </div>
  </section>;
}

function ProjectCard({ project, roles, skills, saved, favoritesLoading, swipeBusy, swipeDisabled, onSwipe, onFavorite }: { project: Project; roles: CatalogItem[]; skills: CatalogItem[]; saved: boolean; favoritesLoading: boolean; swipeBusy: boolean; swipeDisabled: boolean; onSwipe: (decision: SwipeDecision) => void; onFavorite: (value: boolean) => void }) {
  return <article className="catalog-card catalog-card--project"><div className="catalog-card__cover catalog-card__cover--project"><strong>{project.title}</strong><span>{project.status === 'open' ? 'Открыт для участников' : project.status}</span></div>
    <div className="catalog-card__title-row"><h3>{project.title}</h3><CardBookmark kind="project" id={project.id} saved={saved} disabled={favoritesLoading} onChange={(_, value) => onFavorite(value)} /></div>
    <p className="catalog-card__role">{project.role_ids.length ? `Роли: ${project.role_ids.map((id) => roles.find((role) => role.id === id)?.name ?? '').filter(Boolean).join(', ')}` : 'Ищем участников в команду'}</p>
    <div className="catalog-card__chips">{project.skills.map((skill) => <span key={skill.skill_id}>{skills.find((item) => item.id === skill.skill_id)?.name ?? 'Навык'}</span>)}</div>
    <p className="catalog-card__description">{project.description}</p>
    <SwipeActions kind="project" name={project.title} disabled={swipeDisabled} busy={swipeBusy} onSwipe={onSwipe} />
  </article>;
}

function ProfileCard({ profile, roles, skills, saved, favoritesLoading, swipeBusy, swipeDisabled, onSwipe, onFavorite }: { profile: PublicProfile; roles: CatalogItem[]; skills: CatalogItem[]; saved: boolean; favoritesLoading: boolean; swipeBusy: boolean; swipeDisabled: boolean; onSwipe: (decision: SwipeDecision) => void; onFavorite: (value: boolean) => void }) {
  const name = [profile.first_name, profile.last_name].filter(Boolean).join(' ') || `@${profile.username}`;
  const githubUrl = safeGitHubUrl(profile.github_url);
  return <article className="catalog-card catalog-card--specialist"><div className="catalog-card__cover catalog-card__cover--portrait"><ProfileAvatar name={name} src={publicProfilePhotoUrl(profile.avatar_url)} className="catalog-card__initials" /></div>
    <div className="catalog-card__title-row"><h3>{name}</h3><CardBookmark kind="profile" id={profile.user_id} saved={saved} disabled={favoritesLoading} onChange={(_, value) => onFavorite(value)} /></div>
    <p className="catalog-card__role">{roles.find((role) => role.id === profile.role_id)?.name ?? 'Специалист'}</p>
    <div className="catalog-card__chips">{profile.skills.map((skill) => <span key={skill.skill_id}>{skills.find((item) => item.id === skill.skill_id)?.name ?? 'Навык'}</span>)}</div>
    <p className="catalog-card__description">{profile.bio}</p>
    {profile.experience ? <p><strong>Опыт:</strong> {profile.experience}</p> : null}
    {githubUrl ? <a href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a> : null}
    <SwipeActions kind="profile" name={name} disabled={swipeDisabled} busy={swipeBusy} onSwipe={onSwipe} />
  </article>;
}
