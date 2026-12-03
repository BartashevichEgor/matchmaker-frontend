import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { MatchesPage } from './MatchesPage';

const api = vi.hoisted(() => ({ getMatches: vi.fn(), getMatch: vi.fn(), joinMatch: vi.fn() }));
const auth = vi.hoisted(() => ({ user: { id: '7' } }));
vi.mock('../../shared/lib/api/matching-api', () => api);
vi.mock('../../app/providers/AuthProvider', () => ({ useAuth: () => auth }));

describe('MatchesPage', () => {
  beforeEach(() => {
    api.getMatches.mockReset();
    api.getMatch.mockReset();
    api.joinMatch.mockReset();
    auth.user = { id: '7' };
  });

  it('shows match summaries and links authorized participants to chat', async () => {
    api.getMatches.mockResolvedValue([{
      id: 42,
      project_id: 9,
      candidate_id: 7,
      candidate_joined: false,
      candidate_can_join: true,
      created_at: '2026-11-15T12:00:00Z',
      room_key: 'match:42',
      project: { id: 9, title: 'API Platform', owner_id: 3, kind: 'project' },
      candidate: { user_id: 7, display_name: 'Ada Lovelace', headline: 'Backend-разработчик', avatar_url: null },
    }]);

    render(<MemoryRouter><MatchesPage /></MemoryRouter>);

    expect(await screen.findByRole('heading', { name: 'API Platform' })).toBeInTheDocument();
    expect(screen.getByText('Специалист: Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Открыть чат' })).toHaveAttribute('href', '/chat/42');
  });

  it('lets only the eligible candidate join and refreshes the durable state', async () => {
    const user = userEvent.setup();
    const match = {
      id: 42, project_id: 9, candidate_id: 7, candidate_joined: false, candidate_can_join: true,
      created_at: '2026-11-15T12:00:00Z', room_key: 'match:42',
      project: { id: 9, title: 'API Platform', owner_id: 3, kind: 'project' as const },
      candidate: { user_id: 7, display_name: 'Ada Lovelace', headline: null, avatar_url: null },
    };
    api.getMatches.mockResolvedValue([match]);
    api.joinMatch.mockResolvedValue({ message: 'joined' });
    api.getMatch.mockResolvedValue({ ...match, candidate_joined: true, candidate_can_join: false });
    render(<MemoryRouter><MatchesPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Принять участие' }));
    expect(api.joinMatch).toHaveBeenCalledWith(42);
    expect(await screen.findByRole('status')).toHaveTextContent('Вы присоединились к проекту.');
    expect(screen.queryByRole('button', { name: 'Принять участие' })).not.toBeInTheDocument();
  });

  it('prevents duplicate join requests while the first request is pending', async () => {
    const user = userEvent.setup();
    const match = {
      id: 52, project_id: 9, candidate_id: 7, candidate_joined: false, candidate_can_join: true,
      created_at: '2026-11-15T12:00:00Z', room_key: 'match:52',
      project: { id: 9, title: 'Pending project', owner_id: 3, kind: 'project' as const },
      candidate: { user_id: 7, display_name: 'Ada', headline: null, avatar_url: null },
    };
    api.getMatches.mockResolvedValue([match]);
    let resolveJoin!: (value: { message: string }) => void;
    api.joinMatch.mockReturnValue(new Promise((resolve) => { resolveJoin = resolve; }));
    api.getMatch.mockResolvedValue({ ...match, candidate_joined: true, candidate_can_join: false });
    render(<MemoryRouter><MatchesPage /></MemoryRouter>);
    const button = await screen.findByRole('button', { name: 'Принять участие' });
    await user.click(button);
    expect(button).toBeDisabled();
    expect(api.joinMatch).toHaveBeenCalledTimes(1);
    resolveJoin({ message: 'joined' });
    expect(await screen.findByRole('status')).toHaveTextContent('Вы присоединились к проекту.');
  });

  it('hides join action for ineligible candidates and project owners', async () => {
    api.getMatches.mockResolvedValue([{
      id: 43, project_id: 9, candidate_id: 7, candidate_joined: false, candidate_can_join: false,
      created_at: '2026-11-15T12:00:00Z', room_key: 'match:43',
      project: { id: 9, title: 'Closed project', owner_id: 3, kind: 'project' },
      candidate: { user_id: 7, display_name: 'Ada', headline: null, avatar_url: null },
    }]);
    const view = render(<MemoryRouter><MatchesPage /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'Closed project' });
    expect(screen.queryByRole('button', { name: 'Принять участие' })).not.toBeInTheDocument();
    view.unmount();
    auth.user = { id: '3' };
    api.getMatches.mockResolvedValue([{
      id: 44, project_id: 9, candidate_id: 7, candidate_joined: true, candidate_can_join: false,
      created_at: '2026-11-15T12:00:00Z', room_key: 'match:44',
      project: { id: 9, title: 'Open project', owner_id: 3, kind: 'project' },
      candidate: { user_id: 7, display_name: 'Ada', headline: null, avatar_url: null },
    }]);
    render(<MemoryRouter><MatchesPage /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'Open project' });
    expect(screen.queryByRole('button', { name: 'Принять участие' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Кандидат присоединился к проекту.');
  });

  it('shows an empty state when there are no matches', async () => {
    api.getMatches.mockResolvedValue([]);
    render(<MemoryRouter><MatchesPage /></MemoryRouter>);
    expect(await screen.findByText('Пока нет взаимных симпатий. Они появятся здесь.')).toBeInTheDocument();
  });

  it('redirects to login when the API reports an expired session', async () => {
    api.getMatches.mockRejectedValue(new ApiClientError(401, 'Сессия завершена.'));
    render(<MemoryRouter initialEntries={['/matches']}><Routes>
      <Route path="/matches" element={<MatchesPage />} />
      <Route path="/login" element={<h1>Вход</h1>} />
    </Routes></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
  });
});
