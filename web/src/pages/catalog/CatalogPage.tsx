import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Accordion } from '../../shared/ui/Accordion';
import { ApiClientError } from '../../shared/lib/api-client';
import { getMyProject, getProfiles, getProjects, getRecommendedCandidates, getRecommendedProjects, getRole, getRoles, getSkills, type CatalogItem, type Project, type PublicProfile } from '../../shared/lib/api/cards-api';
import { getOnboarding, type Onboarding } from '../../shared/lib/api/onboarding-api';
import { getFavorites } from '../../shared/lib/api/favorites-api';
import { NOTIFICATIONS_UPDATED_EVENT, swipeDeveloperToProject, swipeProjectToDeveloper, type MatchRead, type SwipeDecision } from '../../shared/lib/api/matching-api';
import { SkillPicker } from '../../features/skills/ui/SkillPicker';
import { RolePicker } from '../../features/roles/ui/RolePicker';
import { SegmentedTabs } from '../../shared/ui/SegmentedTabs';
import { DiscoveryCard } from '../../features/discovery-cards/ui/DiscoveryCard';

type CatalogMode = 'profiles' | 'projects';
const PAGE_SIZE = 20;
const WORK_FORMAT_OPTIONS = [
  { value: '', label: 'Любой формат' },
  { value: 'remote', label: 'Удалённо' },
  { value: 'hybrid', label: 'Гибрид' },
  { value: 'onsite', label: 'В офисе' },
] as const;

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
    load.then(async (cards) => {
      const cardRoleIds = cards.flatMap((card) => 'role_ids' in card ? card.role_ids : card.role_id ? [card.role_id] : []);
      const missingRoleIds = [...new Set(cardRoleIds)].filter((id) => !roles.some((role) => role.id === id));
      const hydratedRoles = await Promise.all(missingRoleIds.map((id) => getRole(id, controller.signal).catch(() => null)));
      if (controller.signal.aborted) return;
      if (hydratedRoles.some(Boolean)) setRoles((current) => [...current, ...hydratedRoles.filter((role): role is CatalogItem => role !== null && !current.some((item) => item.id === role.id))]);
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
  const selectedRole = roles.find((role) => String(role.id) === roleId);
  const selectedWorkFormat = WORK_FORMAT_OPTIONS.find((option) => option.value === workFormat) ?? WORK_FORMAT_OPTIONS[0];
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
    <div className="catalog-page__heading"><h1 id="catalog-title">{mode === 'projects' ? 'Найти проект' : 'Найти специалистов'}</h1><button className="catalog-page__filter-icon" type="button" aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={() => setFiltersOpen((open) => !open)}><svg className="catalog-filter-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6h16M7 12h10m-7 6h4" /><circle cx="8" cy="6" r="1.5" /><circle cx="15" cy="12" r="1.5" /><circle cx="12" cy="18" r="1.5" /></svg><span>Фильтры</span></button></div>
    {showSwitcher ? <SegmentedTabs items={[{ value: 'projects', label: 'Проекты' }, { value: 'profiles', label: 'Специалисты' }]} value={mode} ariaLabel="Тип каталога" onChange={(nextMode) => { if (nextMode === mode) return; setState('loading'); setMode(nextMode); setProjectContextState(nextMode === 'profiles' ? 'loading' : 'ready'); setOffset(0); }} /> : null}
    <div className="catalog-layout">
      <aside id="catalog-filters" className={`catalog-filter${filtersOpen ? ' catalog-filter--mobile-open' : ''}`} aria-label="Фильтры каталога">
        <h2>Фильтры</h2>
        <div className="catalog-filter__field"><RolePicker value={selectedRole ? [selectedRole] : []} onChange={(items) => {
          const nextRole = items[0] ?? null;
          if (nextRole) setRoles((current) => current.some((role) => role.id === nextRole.id) ? current : [...current, nextRole]);
          const nextRoleId = nextRole ? String(nextRole.id) : '';
          if (nextRoleId !== roleId) applyFilter(() => setRoleId(nextRoleId));
        }} multiple={false} label="Роль" allowCreate /></div>
        <div className="catalog-filter__field"><SkillPicker value={selectedSkill ? [selectedSkill] : []} onChange={(items) => applyFilter(() => {
          const nextSkill = items[0] ?? null;
          setSelectedSkill(nextSkill);
          if (nextSkill) setSkills((current) => current.some((skill) => skill.id === nextSkill.id) ? current : [...current, nextSkill]);
        })} multiple={false} label="Навык" allowCreate={false} /></div>
        <div className="catalog-filter__field">
          <span>Формат работы</span>
          <Accordion className="catalog-filter__collapse" title={selectedWorkFormat.label} open={workFormatFilterOpen} onToggle={() => setWorkFormatFilterOpen((open) => !open)}>
            <div className="catalog-filter__options" role="group" aria-label="Формат работы">
              {WORK_FORMAT_OPTIONS.map((option) => <button className="catalog-filter__option" type="button" key={option.value || 'any'} aria-pressed={workFormat === option.value} onClick={() => { applyFilter(() => setWorkFormat(option.value)); setWorkFormatFilterOpen(false); }}>{option.label}</button>)}
            </div>
          </Accordion>
        </div>
      </aside>
      <div className="catalog-results"><h2>Подходят тебе</h2>
        {matchNotice ? <div className="catalog-match-notice" role="status"><p>Взаимная симпатия с «{matchNotice.project.title}».</p><div className="catalog-match-notice__actions"><Link className="button button-primary" to="/matches">Перейти к мэтчам</Link><button className="button button-secondary" type="button" onClick={() => setMatchNotice(null)}>Продолжить каталог</button></div></div> : null}
        {swipeError ? <p role="alert">{swipeError}</p> : null}
        {mode === 'profiles' && projectContextState === 'error' ? <div role="alert"><p>{projectContextError}</p><button className="button button-primary" type="button" onClick={() => setProjectContextRequest((value) => value + 1)}>Повторить</button></div> : null}
        {favoritesState === 'error' ? <div role="alert"><p>Не удалось загрузить состояние избранного: {favoritesError}</p><button className="button button-primary" type="button" onClick={() => setFavoritesRequest((value) => value + 1)}>Повторить</button></div> : null}
        {state === 'loading' ? <p role="status">Загружаем каталог…</p> : null}
        {state === 'error' ? <div role="alert"><p>{error}</p><button className="button button-primary" type="button" onClick={() => setRequest((value) => value + 1)}>Повторить</button></div> : null}
        {state === 'ready' && mode === 'projects' && !currentProject ? <p>{offset === 0 ? 'В каталоге пока нет проектов.' : 'По выбранным фильтрам больше нет проектов.'}</p> : null}
        {state === 'ready' && mode === 'profiles' && !currentProfile ? <p>{offset === 0 ? 'По выбранным фильтрам специалистов нет.' : 'По выбранным фильтрам больше нет специалистов.'}</p> : null}
        {state === 'ready' && mode === 'projects' && currentProject ? <DiscoveryCard key={currentProject.id} kind="project" card={currentProject} roles={roles} skills={skills} saved={savedProjects.includes(currentProject.id)} favoritesLoading={favoritesState !== 'ready'} swipeBusy={pendingSwipeKey === `project:${currentProject.id}`} swipeDisabled={currentProject.status !== 'open' || currentProject.visibility !== 'published' || Boolean(pendingSwipeKey)} returnTo="/feed" onSwipe={(decision) => void swipe('project', currentProject.id, decision)} onFavorite={(value) => setSaved('project', currentProject.id, value)} /> : null}
        {state === 'ready' && mode === 'profiles' && currentProfile ? <DiscoveryCard key={currentProfile.user_id} kind="profile" card={currentProfile} roles={roles} skills={skills} saved={savedProfiles.includes(currentProfile.user_id)} favoritesLoading={favoritesState !== 'ready'} swipeBusy={pendingSwipeKey === `profile:${currentProfile.user_id}`} swipeDisabled={projectActionDisabled || Boolean(pendingSwipeKey)} returnTo="/feed" onSwipe={(decision) => void swipe('profile', currentProfile.user_id, decision)} onFavorite={(value) => setSaved('profile', currentProfile.user_id, value)} /> : null}
      </div>
    </div>
  </section>;
}
