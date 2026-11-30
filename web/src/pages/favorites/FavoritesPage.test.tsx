import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FavoritesPage } from './FavoritesPage';

describe('FavoritesPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads private saved profiles and projects from their respective tabs', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/auth/web/refresh')) return response({ access_token: 'token', csrf_token: 'csrf' });
      if (url.pathname.endsWith('/favorites') && url.searchParams.get('kind') === 'profile') return response([{ user_id: 4, username: 'dev', first_name: 'Анна', last_name: 'Иванова', bio: 'Разработчик', github_url: null, experience: '', interests: '', role_id: null, work_format: 'remote', skills: [] }]);
      if (url.pathname.endsWith('/favorites')) return response([{ id: 9, owner_id: 2, title: 'Project Nine', description: 'Описание проекта', status: 'open', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z', skills: [], role_ids: [], kind: 'project', work_format: 'remote', commitment: 'flexible', website_url: null, logo_url: null, visibility: 'published' }]);
      return response([]);
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<FavoritesPage />);
    expect(await screen.findByRole('heading', { name: 'Анна Иванова' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Проекты' }));
    expect(await screen.findByRole('heading', { name: 'Project Nine' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('kind=project'), expect.anything());
  });
});

function response(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
