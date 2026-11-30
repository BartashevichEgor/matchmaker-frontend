import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { MatchesPage } from './MatchesPage';

const api = vi.hoisted(() => ({ getMatches: vi.fn() }));
vi.mock('../../shared/lib/api/matching-api', () => api);

describe('MatchesPage', () => {
  beforeEach(() => {
    api.getMatches.mockReset();
  });

  it('shows match summaries and links authorized participants to chat', async () => {
    api.getMatches.mockResolvedValue([{
      id: 42,
      project_id: 9,
      candidate_id: 7,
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
