import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    if (path.endsWith('/roles')) return json([{ id: 4, name: 'Backend-разработчик' }]);
    if (path.endsWith('/skills')) return json([{ id: 2, name: 'TypeScript' }]);
    if (path.endsWith('/favorites')) {
      const favorites = Array.isArray(overrides.favorites) ? overrides.favorites : [];
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const limit = Number(url.searchParams.get('limit') ?? 20);
      return json(favorites.slice(offset, offset + limit));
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

  it('loads a project card and persists its favorite', async () => {
    const user = userEvent.setup();
    const fetchMock = stubApi({ projects: [{ id: 7, owner_id: 3, title: 'Matchmaker', description: 'Платформа для поиска команды.', status: 'open', created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z', skills: [{ skill_id: 2, weight: 3 }], role_ids: [4], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' }] });
    render(<CatalogPage />);
    expect(await screen.findByRole('heading', { name: 'Matchmaker' })).toBeInTheDocument();
    const card = screen.getByRole('article');
    expect(within(card).getByText('TypeScript')).toBeInTheDocument();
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
    render(<CatalogPage />);
    const savedButton = await screen.findByRole('button', { name: 'Убрать из избранного' });
    expect(savedButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not reload favorites while the search query changes', async () => {
    const user = userEvent.setup();
    const fetchMock = stubApi({ onboarding: onboarding('developer', true, false), projects: [] });
    render(<CatalogPage />);
    expect(await screen.findByText('В каталоге пока нет проектов.')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Поиск' }), 'frontend');
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => new URL(String(input)).searchParams.get('q') === 'frontend')).toBe(true));
    expect(fetchMock.mock.calls.filter(([input]) => new URL(String(input)).pathname.endsWith('/favorites'))).toHaveLength(1);
  });

  it('shows people cards for project owners without a catalog switcher', async () => {
    stubApi({ onboarding: onboarding('project', false, true), profiles: [{ user_id: 42, username: 'tester', first_name: 'Анна', last_name: 'Иванова', bio: 'Ищу проект', github_url: null, experience: '', interests: '', role_id: 4, work_format: 'remote', skills: [{ skill_id: 2, level: 4 }] }] });
    render(<CatalogPage />);
    expect(await screen.findByRole('heading', { name: 'Анна Иванова' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist', { name: 'Тип каталога' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('article')).getByText('Backend-разработчик')).toBeInTheDocument();
  });

  it('shows empty state when the API returns no cards', async () => {
    stubApi({ onboarding: onboarding('developer', true, false), projects: [] });
    render(<CatalogPage />);
    expect(await screen.findByText('В каталоге пока нет проектов.')).toBeInTheDocument();
  });

  it('sends role filters and bounded pagination to the API', async () => {
    const user = userEvent.setup();
    const page = Array.from({ length: 20 }, (_, index) => ({ id: index + 1, owner_id: 3, title: `Project ${index + 1}`, description: 'Project description', status: 'open', created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z', skills: [], role_ids: [4], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' }));
    const fetchMock = stubApi({ projects: page });
    render(<CatalogPage />);
    await user.click(await screen.findByRole('button', { name: 'Роль' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Роль' }), '4');
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => new URL(String(input)).searchParams.get('role_id') === '4')).toBe(true));
    await user.click(await screen.findByRole('button', { name: 'Ещё' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => new URL(String(input)).searchParams.get('offset') === '20')).toBe(true));
  });

  it('shows a retry state when project catalog fails', async () => {
    const user = userEvent.setup();
    const fetchMock = stubApi({ projects: json({ detail: 'Unavailable' }, 503) });
    render(<CatalogPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер временно недоступен');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    await waitFor(() => expect(fetchMock.mock.calls.filter(([input]) => String(input).includes('/projects?')).length).toBeGreaterThan(1));
  });
});
