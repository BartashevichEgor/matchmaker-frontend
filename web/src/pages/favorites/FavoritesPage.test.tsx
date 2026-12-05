import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { FavoritesPage } from './FavoritesPage';

describe('FavoritesPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads private saved profiles and projects from their respective tabs', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/auth/web/refresh')) return response({ access_token: 'token', csrf_token: 'csrf' });
      if (url.pathname.endsWith('/projects/mine')) return response(null);
      if (url.pathname.endsWith('/favorites') && url.searchParams.get('kind') === 'profile') return response([{ user_id: 4, username: 'dev', first_name: 'Анна', last_name: 'Иванова', bio: 'Разработчик', github_url: null, experience: '5 лет', interests: 'Open source', role_id: 1, work_format: 'remote', skills: [{ skill_id: 2, level: 4 }] }]);
      if (url.pathname.endsWith('/favorites')) return response([{ id: 9, owner_id: 2, title: 'Project Nine', description: 'Описание проекта', status: 'open', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', skills: [{ skill_id: 2, weight: 3 }], role_ids: [1], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' }]);
      if (url.pathname.endsWith('/roles')) return response([{ id: 1, name: 'Разработчик' }]);
      if (url.pathname.endsWith('/skills')) return response([{ id: 2, name: 'TypeScript' }]);
      return response([]);
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<MemoryRouter><FavoritesPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Анна Иванова' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Подробнее' })).toHaveAttribute('href', '/profiles/4');
    expect(screen.getByRole('button', { name: 'Специалисты' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Нравится профиль Анна Иванова' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Проекты' }));
    expect(await screen.findByRole('heading', { name: 'Project Nine' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Проекты' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Специалисты' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('link', { name: 'Подробнее' })).toHaveAttribute('href', '/projects/9');
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('kind=project'), expect.anything());
    await user.click(screen.getByRole('button', { name: 'Нравится проект Project Nine' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Отклик отправлен');
    expect(fetchMock.mock.calls.some(([input, init]) => new URL(String(input)).pathname.endsWith('/projects/9/my-swipe') && init?.method === 'PUT')).toBe(true);
  });

  it('removes a favorite only after the server confirms it', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/auth/web/refresh')) return response({ access_token: 'token', csrf_token: 'csrf' });
      if (url.pathname.endsWith('/projects/mine')) return response(null);
      if (url.pathname.endsWith('/favorites') && url.searchParams.get('kind') === 'profile') return response([{ user_id: 4, username: 'dev', first_name: 'Анна', last_name: 'Иванова', bio: 'Разработчик', github_url: null, experience: '', interests: '', role_id: null, work_format: 'remote', skills: [] }]);
      if (url.pathname.endsWith('/favorites') || url.pathname.endsWith('/roles') || url.pathname.endsWith('/skills')) return response([]);
      return new Response(null, { status: 204 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<MemoryRouter><FavoritesPage /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'Анна Иванова' });
    await user.click(screen.getByRole('button', { name: 'Убрать из избранного' }));
    expect(await screen.findByText('Здесь пока ничего нет.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input, init]) => new URL(String(input)).pathname.endsWith('/favorites/profile/4') && init?.method === 'DELETE')).toBe(true);
  });

  it('locks all swipe actions until the current favorite swipe finishes', async () => {
    let resolveSwipe!: (response: Response) => void;
    const pendingSwipe = new Promise<Response>((resolve) => { resolveSwipe = resolve; });
    const project = { id: 12, owner_id: 99, title: 'Owner project', description: 'A project accepting candidates', status: 'open', created_at: '', updated_at: '', skills: [], role_ids: [], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' };
    const profiles = [
      { user_id: 4, username: 'first', first_name: 'First', last_name: 'Developer', bio: 'Profile one', github_url: null, experience: '', interests: '', role_id: 1, work_format: 'remote', skills: [] },
      { user_id: 5, username: 'second', first_name: 'Second', last_name: 'Developer', bio: 'Profile two', github_url: null, experience: '', interests: '', role_id: 1, work_format: 'remote', skills: [] },
    ];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/auth/web/refresh')) return response({ access_token: 'token', csrf_token: 'csrf' });
      if (url.pathname.endsWith('/projects/mine')) return response(project);
      if (url.pathname.endsWith('/favorites') && url.searchParams.get('kind') === 'profile') return response(profiles);
      if (url.pathname.endsWith('/roles')) return response([{ id: 1, name: 'Developer' }]);
      if (url.pathname.endsWith('/skills')) return response([]);
      if (url.pathname.endsWith('/projects/12/candidates/4/swipe') && init?.method === 'PUT') return pendingSwipe;
      return response({ decision: 'like', match: null });
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<MemoryRouter><FavoritesPage /></MemoryRouter>);

    await screen.findByRole('heading', { name: 'First Developer' });
    const firstLike = screen.getByRole('button', { name: 'Нравится профиль First Developer' });
    const secondLike = screen.getByRole('button', { name: 'Нравится профиль Second Developer' });
    await user.click(firstLike);

    expect(firstLike).toBeDisabled();
    expect(secondLike).toBeDisabled();
    expect(fetchMock.mock.calls.filter(([input, init]) => new URL(String(input)).pathname.endsWith('/candidates/5/swipe') && init?.method === 'PUT')).toHaveLength(0);

    resolveSwipe(response({ decision: 'like', match: null }));
    await screen.findByText('Отклик отправлен. Карточка останется в избранном.');
    expect(secondLike).toBeEnabled();
  });
});

function response(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
