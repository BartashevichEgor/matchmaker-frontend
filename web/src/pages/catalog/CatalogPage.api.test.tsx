import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CatalogPage } from './CatalogPage';

const onboarding = (mode: 'developer' | 'project', profile: boolean, project: boolean) => ({
  mode,
  profile: { exists: profile, complete: profile, visibility: profile ? 'published' : null },
  project: { exists: project, complete: project, visibility: project ? 'published' : null },
  next_setup: 'none', can_create_project: !project,
});

function stubApi(overrides: Record<string, unknown> = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const path = url.pathname;
    if (path.endsWith('/auth/web/refresh')) return json({ access_token: 'access', csrf_token: 'csrf', expires_in: 900 });
    if (path.endsWith('/onboarding')) return json(overrides.onboarding ?? onboarding('developer', true, true));
    if (path.endsWith('/roles')) {
      if (init?.method === 'POST') return json({ id: 99, name: 'QA engineer' });
      const roles = Array.isArray(overrides.roles) ? overrides.roles as { id: number; name: string }[] : [{ id: 4, name: 'Backend-разработчик' }];
      const query = url.searchParams.get('q')?.toLocaleLowerCase();
      return json(query ? roles.filter((role) => role.name.toLocaleLowerCase().includes(query)) : roles);
    }
    if (path.endsWith('/skills')) {
      if (init?.method === 'POST') return json({ id: 99, name: 'Rust' });
      if (url.searchParams.get('q')?.toLocaleLowerCase() === 'rust') return json([{ id: 99, name: 'Rust' }]);
      return json([{ id: 2, name: 'TypeScript' }]);
    }
    if (path.endsWith('/projects/mine')) return json(overrides.myProject ?? null);
    if (path.includes('/my-swipe') || path.endsWith('/swipe')) return overrides.swipeFailure instanceof Response ? overrides.swipeFailure : json(overrides.swipeResult ?? { decision: 'like', match: null });
    if (path.endsWith('/projects/mine')) return json(overrides.myProject ?? null);
    if (path.includes('/my-swipe') || path.endsWith('/swipe')) return json(overrides.swipeResult ?? { decision: 'like', match: null });
    if (path.endsWith('/favorites')) {
      const favorites = Array.isArray(overrides.favorites) ? overrides.favorites : [];
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      return json(favorites.slice(offset, offset + limit));
    }
    if (path.endsWith('/recommendations/projects')) {
      if (overrides.projects instanceof Response) return overrides.projects;
      const projects = Array.isArray(overrides.projects) ? overrides.projects : [];
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      return json(projects.slice(offset, offset + limit).map((project) => ({ project, score: 0.75, matched_skill_ids: [] })));
    }
    if (path.includes('/recommendations/candidates')) {
      const profiles = Array.isArray(overrides.profiles) ? overrides.profiles : [];
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      return json(profiles.slice(offset, offset + limit).map((profile) => ({ profile, score: 0.75, matched_skill_ids: [] })));
    }
    if (path.endsWith('/projects') && init?.method !== 'PUT') return overrides.projects instanceof Response ? overrides.projects : json(overrides.projects ?? []);
    if (path.endsWith('/profiles')) return json(overrides.profiles ?? []);
    if (path.includes('/favorites/')) return new Response(null, { status: 204 });
    return json({});
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('CatalogPage API integration', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps the filter control labeled and renders its decorative icon', async () => {
    stubApi({ onboarding: onboarding('developer', true, false), projects: [] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    const filterButton = await screen.findByRole('button', { name: 'Фильтры' });
    expect(filterButton).toHaveAttribute('aria-expanded', 'false');
    expect(filterButton).toHaveAttribute('aria-controls', 'catalog-filters');
    expect(filterButton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    await userEvent.setup().click(filterButton);
    expect(filterButton).toHaveAttribute('aria-expanded', 'true');
  });

  it('loads a project card and persists its favorite', async () => {
    const user = userEvent.setup();
    const fetchMock = stubApi({ projects: [{ id: 7, owner_id: 3, title: 'Matchmaker', description: 'Платформа для поиска команды.', status: 'open', created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z', skills: [{ skill_id: 2, weight: 3 }], role_ids: [4], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' }] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Matchmaker' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Подробнее' })).toHaveAttribute('href', '/projects/7');
    const card = screen.getByRole('article');
    expect(within(card).getByText('TypeScript')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Пропустить проект Matchmaker' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Нравится проект Matchmaker' })).toBeInTheDocument();
    await waitFor(() => expect(within(card).getByRole('button', { name: 'Сохранить в избранное' })).toBeEnabled());
    await user.click(within(card).getByRole('button', { name: 'Сохранить в избранное' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/favorites/project/7'), expect.objectContaining({ method: 'PUT' })));
    await user.click(within(card).getByRole('button', { name: 'Убрать из избранного' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/favorites/project/7'), expect.objectContaining({ method: 'DELETE' })));
  });

  it('loads saved state beyond the first 100 favorites', async () => {
    const project = { id: 101, owner_id: 3, title: 'Saved project', description: 'Project description.', status: 'open', created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z', skills: [], role_ids: [4], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    const favorites = Array.from({ length: 101 }, (_, index) => ({ ...project, id: index + 1 }));
    stubApi({ projects: [project], favorites });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    const savedButton = await screen.findByRole('button', { name: 'Убрать из избранного' });
    expect(savedButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('has no free-text search and applies catalog filters to project recommendations', async () => {
    const user = userEvent.setup();
    const fetchMock = stubApi({ onboarding: onboarding('developer', true, false), projects: [] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByText('В каталоге пока нет проектов.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Поиск' })).not.toBeInTheDocument();
    await user.type(screen.getByRole('combobox', { name: 'Роль' }), 'Backend');
    await user.click(await screen.findByRole('option', { name: 'Backend-разработчик' }));
    await user.type(screen.getByRole('combobox', { name: 'Навык' }), 'Type');
    await user.click(await screen.findByRole('option', { name: 'TypeScript' }));
    const workFormatAccordion = screen.getByRole('button', { name: 'Любой формат' });
    workFormatAccordion.focus();
    await user.keyboard('{Enter}');
    await user.click(within(screen.getByRole('group', { name: 'Формат работы' })).getByRole('button', { name: 'Гибрид' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => {
      const url = new URL(String(input), 'http://localhost');
      return url.pathname.endsWith('/recommendations/projects') && url.searchParams.get('role_id') === '4'
        && url.searchParams.get('skill_id') === '2' && url.searchParams.get('work_format') === 'hybrid'
        && url.searchParams.get('offset') === '0';
    })).toBe(true));
    expect(fetchMock.mock.calls.some(([input]) => new URL(String(input), 'http://localhost').pathname === '/api/v1/projects')).toBe(false);
    expect(fetchMock.mock.calls.filter(([input]) => !['/skills', '/roles'].some((path) => new URL(String(input), 'http://localhost').pathname.endsWith(path)))
      .every(([input]) => !new URL(String(input), 'http://localhost').searchParams.has('q'))).toBe(true);
    expect(fetchMock.mock.calls.filter(([input]) => new URL(String(input)).pathname.endsWith('/favorites'))).toHaveLength(1);
    expect(fetchMock.mock.calls.some(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/skills') && init?.method === 'POST')).toBe(false);
  });

  it('keeps selected catalog filters when the filter panel closes and reopens', async () => {
    const user = userEvent.setup();
    stubApi({ onboarding: onboarding('developer', true, false), projects: [] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    await screen.findByText('В каталоге пока нет проектов.');

    await user.click(screen.getByRole('button', { name: 'Фильтры' }));
    await user.type(screen.getByRole('combobox', { name: 'Роль' }), 'Backend');
    await user.click(await screen.findByRole('option', { name: 'Backend-разработчик' }));
    await user.click(screen.getByRole('button', { name: 'Фильтры' }));
    await user.click(screen.getByRole('button', { name: 'Фильтры' }));

    expect(screen.getByText('Backend-разработчик')).toBeInTheDocument();
  });

  it('stays ready when the active any-role filter is selected again', async () => {
    const user = userEvent.setup();
    stubApi({ onboarding: onboarding('developer', true, false), projects: [] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByText('В каталоге пока нет проектов.')).toBeInTheDocument();

    await user.type(screen.getByRole('combobox', { name: 'Роль' }), 'Backend');
    await user.click(await screen.findByRole('option', { name: 'Backend-разработчик' }));
    await user.type(screen.getByRole('combobox', { name: 'Роль' }), 'Backend');
    await user.click(await screen.findByRole('option', { name: /Backend-разработчик · уже выбрано/ }));

    expect(screen.getByText('В каталоге пока нет проектов.')).toBeInTheDocument();
    expect(screen.queryByText('Загружаем каталог…')).not.toBeInTheDocument();
  });

  it('filters recommendations by the canonical ID of a custom skill without creating it', async () => {
    const user = userEvent.setup();
    const project = { id: 45, owner_id: 3, title: 'Rust project', description: 'A Rust team.', status: 'open', created_at: '', updated_at: '', skills: [{ skill_id: 99, weight: 3 }], role_ids: [4], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    const fetchMock = stubApi({ onboarding: onboarding('developer', true, false), projects: [project] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    await user.type(await screen.findByRole('combobox', { name: 'Навык' }), 'Rust');
    await user.click(await screen.findByRole('option', { name: 'Rust' }));

    expect(await screen.findByRole('heading', { name: 'Rust project' })).toBeInTheDocument();
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => {
      const url = new URL(String(input), 'http://localhost');
      return url.pathname.endsWith('/recommendations/projects') && url.searchParams.get('skill_id') === '99';
    })).toBe(true));
    expect(within(screen.getByRole('article')).getByText('Rust')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/skills') && init?.method === 'POST')).toBe(false);
  });

  it('finds a custom role in catalog filters and sends its shared ID', async () => {
    const user = userEvent.setup();
    const project = { id: 46, owner_id: 3, title: 'SDET project', description: 'A project for test automation.', status: 'open', created_at: '', updated_at: '', skills: [], role_ids: [99], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    const fetchMock = stubApi({ onboarding: onboarding('developer', true, false), projects: [project], roles: [{ id: 99, name: 'SDET' }] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    await user.type(await screen.findByRole('combobox', { name: 'Роль' }), 'SDET');
    await user.click(await screen.findByRole('option', { name: 'SDET' }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => {
      const url = new URL(String(input), 'http://localhost');
      return url.pathname.endsWith('/recommendations/projects') && url.searchParams.get('role_id') === '99';
    })).toBe(true));
    expect(await screen.findByRole('heading', { name: 'SDET project' })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/roles') && init?.method === 'POST')).toBe(false);
  });

  it('applies catalog filters to candidate recommendations for a project owner', async () => {
    const user = userEvent.setup();
    const myProject = { id: 9, owner_id: 3, title: 'My project', description: 'My project description.', status: 'open', created_at: '', updated_at: '', skills: [], role_ids: [4], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    const fetchMock = stubApi({ onboarding: onboarding('project', false, true), myProject, profiles: [] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    await screen.findByText('По выбранным фильтрам специалистов нет.');
    await user.type(screen.getByRole('combobox', { name: 'Роль' }), 'Backend');
    await user.click(await screen.findByRole('option', { name: 'Backend-разработчик' }));
    await user.type(screen.getByRole('combobox', { name: 'Навык' }), 'Type');
    await user.click(await screen.findByRole('option', { name: 'TypeScript' }));
    await user.click(screen.getByRole('button', { name: 'Любой формат' }));
    await user.click(within(screen.getByRole('group', { name: 'Формат работы' })).getByRole('button', { name: 'Гибрид' }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => {
      const url = new URL(String(input), 'http://localhost');
      return url.pathname.endsWith('/recommendations/candidates') && url.searchParams.get('role_id') === '4'
        && url.searchParams.get('skill_id') === '2' && url.searchParams.get('work_format') === 'hybrid';
    })).toBe(true));
    expect(fetchMock.mock.calls.some(([input]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles'))).toBe(false);
  });

  it('shows people cards for project owners without a catalog switcher', async () => {
    stubApi({ onboarding: onboarding('project', false, true), profiles: [{ user_id: 42, username: 'tester', first_name: 'Анна', last_name: 'Иванова', bio: 'Ищу проект', github_url: null, experience: '', interests: '', role_id: 4, work_format: 'remote', skills: [{ skill_id: 2, level: 4 }] }] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Анна Иванова' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Тип каталога' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('article')).getByText('Backend-разработчик')).toBeInTheDocument();
  });

  it('sends developer likes through the developer-to-project endpoint and removes the card', async () => {
    const user = userEvent.setup();
    const project = { id: 7, owner_id: 3, title: 'Matchmaker', description: 'Платформа для поиска команды.', status: 'open', created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z', skills: [], role_ids: [4], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    const fetchMock = stubApi({ onboarding: onboarding('developer', true, false), projects: [project] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Нравится проект Matchmaker' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([input, init]) => String(input).includes('/projects/7/my-swipe') && init?.method === 'PUT' && init.body === JSON.stringify({ decision: 'like' }))).toBe(true));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Matchmaker' })).not.toBeInTheDocument());
    expect(screen.queryByRole('link', { name: 'Перейти к мэтчам' })).not.toBeInTheDocument();
  });

  it('sends project-owner passes with the owned project context', async () => {
    const user = userEvent.setup();
    const profile = { user_id: 42, username: 'tester', first_name: 'Анна', last_name: 'Иванова', bio: 'Ищу проект', github_url: null, experience: '', interests: '', role_id: 4, work_format: 'remote', skills: [] };
    const myProject = { id: 9, owner_id: 3, title: 'My project', description: '', status: 'open', created_at: '', updated_at: '', skills: [], role_ids: [], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    const fetchMock = stubApi({ onboarding: onboarding('project', false, true), profiles: [profile], myProject });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Пропустить профиль Анна Иванова' }));
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/projects/9/recommendations/candidates?'))).toBe(true);
    await waitFor(() => expect(fetchMock.mock.calls.some(([input, init]) => String(input).includes('/projects/9/candidates/42/swipe') && init?.method === 'PUT' && init.body === JSON.stringify({ decision: 'pass' }))).toBe(true));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Анна Иванова' })).not.toBeInTheDocument());
  });

  it('shows the mutual match once and links to the match list', async () => {
    const user = userEvent.setup();
    const project = { id: 7, owner_id: 3, title: 'Matchmaker', description: '', status: 'open', created_at: '', updated_at: '', skills: [], role_ids: [], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    const match = { id: 22, project_id: 7, candidate_id: 3, created_at: '2026-11-15T12:00:00Z', room_key: 'match:22', project: { id: 7, title: 'Matchmaker', owner_id: 5, kind: 'project' }, candidate: { user_id: 3, display_name: 'Анна Иванова', headline: null, avatar_url: null } };
    const fetchMock = stubApi({ onboarding: onboarding('developer', true, false), projects: [project], swipeResult: { decision: 'like', match } });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Нравится проект Matchmaker' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Взаимная симпатия');
    const matchesLink = screen.getByRole('link', { name: 'Перейти к мэтчам' });
    expect(matchesLink).toHaveAttribute('href', '/matches');
    expect(matchesLink).toHaveClass('button', 'button-primary');
    const continueButton = screen.getByRole('button', { name: 'Продолжить каталог' });
    continueButton.focus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([input]) => String(input).includes('/projects/7/my-swipe'))).toHaveLength(1);
  });

  it.each([
    [403, 'У вас нет доступа к этому действию.'],
    [409, 'Карточка проекта больше не принимает отклики или действие уже завершено.'],
    [422, 'Эту карточку нельзя оценить из текущего аккаунта.'],
    [429, 'Слишком много действий. Попробуйте чуть позже.'],
  ])('shows a recoverable message for swipe HTTP %s', async (status, message) => {
    const user = userEvent.setup();
    const project = { id: 7, owner_id: 3, title: 'Matchmaker', description: '', status: 'open', created_at: '', updated_at: '', skills: [], role_ids: [], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    stubApi({ onboarding: onboarding('developer', true, false), projects: [project], swipeFailure: json({ detail: 'failure' }, Number(status)) });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Пропустить проект Matchmaker' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(String(message));
    expect(screen.getByRole('button', { name: 'Нравится проект Matchmaker' })).toBeEnabled();
  });

  it('redirects to login when a swipe returns 401', async () => {
    const user = userEvent.setup();
    const project = { id: 7, owner_id: 3, title: 'Matchmaker', description: '', status: 'open', created_at: '', updated_at: '', skills: [], role_ids: [], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    stubApi({ onboarding: onboarding('developer', true, false), projects: [project], swipeFailure: json({ detail: 'expired' }, 401) });
    render(<MemoryRouter initialEntries={['/feed']}><Routes>
      <Route path="/feed" element={<CatalogPage />} />
      <Route path="/login" element={<h1>Вход</h1>} />
    </Routes></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Пропустить проект Matchmaker' }));
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
  });

  it('disables project-owner actions when the owned project is closed without showing a guidance banner', async () => {
    const myProject = { id: 9, owner_id: 3, title: 'My project', description: '', status: 'closed', created_at: '', updated_at: '', skills: [], role_ids: [], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    stubApi({ onboarding: onboarding('project', false, true), profiles: [{ user_id: 42, username: 'tester', first_name: 'Анна', last_name: 'Иванова', bio: '', github_url: null, experience: '', interests: '', role_id: 4, work_format: 'remote', skills: [] }], myProject });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);

    expect(await screen.findByRole('button', { name: 'Нравится профиль Анна Иванова' })).toBeDisabled();
    expect(screen.queryByText('Откройте и опубликуйте карточку проекта, чтобы оценивать специалистов.')).not.toBeInTheDocument();
  });

  it('shows empty state when the API returns no cards', async () => {
    stubApi({ onboarding: onboarding('developer', true, false), projects: [] });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByText('В каталоге пока нет проектов.')).toBeInTheDocument();
  });

  it('shows one recommendation and advances to the next unseen card after an action', async () => {
    const user = userEvent.setup();
    const page = Array.from({ length: 22 }, (_, index) => ({ id: index === 20 ? 20 : index === 21 ? 21 : index + 1, owner_id: 3, title: index === 20 ? 'Duplicate Project 20' : `Project ${index === 21 ? 21 : index + 1}`, description: 'Project description', status: 'open', created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z', skills: [], role_ids: [4], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' }));
    const fetchMock = stubApi({ projects: page });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Project 1' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Пропустить проект Project 1' }));
    expect(await screen.findByRole('heading', { name: 'Project 2' })).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(1);
    for (let index = 2; index <= 20; index += 1) {
      await user.click(screen.getByRole('button', { name: `Пропустить проект Project ${index}` }));
    }
    expect(await screen.findByRole('heading', { name: 'Project 21' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Duplicate Project 20' })).not.toBeInTheDocument();
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => new URL(String(input), 'http://localhost').searchParams.get('offset') === '20')).toBe(true));
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('shows a retry state when project catalog fails', async () => {
    const user = userEvent.setup();
    const fetchMock = stubApi({ projects: json({ detail: 'Unavailable' }, 503) });
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер временно недоступен');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    await waitFor(() => expect(fetchMock.mock.calls.filter(([input]) => String(input).includes('/projects?')).length).toBeGreaterThan(1));
  });
});
