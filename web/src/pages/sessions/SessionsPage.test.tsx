import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../app/providers/AuthProvider';
import { ProtectedRoute } from '../../app/providers/ProtectedRoute';
import { mockAuthService } from '../../shared/lib/auth/mock-auth-service';
import { SessionsPage } from './SessionsPage';

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  localStorage.setItem('matchmaker:v1:users', JSON.stringify([
    { id: 'user-1', username: 'user', email: 'user@example.com', password: 'password123', createdAt: '2026-01-01T00:00:00.000Z' },
  ]));
  localStorage.setItem('matchmaker:v1:session', JSON.stringify({ userId: 'user-1' }));
});

describe('SessionsPage', () => {
  it('lists and revokes another active session while keeping this login', async () => {
    const user = userEvent.setup();
    const otherSession = {
      id: 'other-session', createdAt: '2026-01-01T00:00:00.000Z', lastUsedAt: null, expiresAt: 1760000000,
      revokedAt: null, revocationReason: null, userAgent: 'Firefox on Linux',
    };
    const getSessions = vi.spyOn(mockAuthService, 'getSessions').mockResolvedValueOnce([otherSession, {
      ...otherSession, id: 'current-old', userAgent: 'Current browser',
    }]).mockResolvedValue([{ ...otherSession, id: 'current-new', userAgent: 'Current browser' }]);
    const revoke = vi.spyOn(mockAuthService, 'revokeSession').mockResolvedValue(undefined);

    render(<MemoryRouter initialEntries={['/sessions']}><AuthProvider authService={mockAuthService}><Routes>
      <Route path="/sessions" element={<ProtectedRoute><SessionsPage /></ProtectedRoute>} />
      <Route path="/login" element={<p>login page</p>} />
    </Routes></AuthProvider></MemoryRouter>);

    expect(await screen.findByText('Firefox on Linux')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Завершить сессию 1' }));
    await waitFor(() => expect(screen.getByText('Current browser')).toBeInTheDocument());
    expect(screen.queryByText('Firefox on Linux')).not.toBeInTheDocument();
    expect(revoke).toHaveBeenCalledWith('other-session');
    expect(screen.queryByText('login page')).not.toBeInTheDocument();
    getSessions.mockRestore();
    revoke.mockRestore();
  });

  it('signs out when revoking the current session', async () => {
    const user = userEvent.setup();
    const getCurrentUser = vi.spyOn(mockAuthService, 'getCurrentUser')
      .mockResolvedValueOnce({ id: 'user-1', username: 'user', email: 'user@example.com', createdAt: '2026-01-01T00:00:00.000Z' })
      .mockResolvedValueOnce(null);
    vi.spyOn(mockAuthService, 'getSessions').mockResolvedValue([{
      id: 'current-session', createdAt: '2026-01-01T00:00:00.000Z', lastUsedAt: null, expiresAt: 1760000000,
      revokedAt: null, revocationReason: null, userAgent: 'Current browser',
    }]);
    vi.spyOn(mockAuthService, 'revokeSession').mockResolvedValue(undefined);

    render(<MemoryRouter initialEntries={['/sessions']}><AuthProvider authService={mockAuthService}><Routes>
      <Route path="/sessions" element={<ProtectedRoute><SessionsPage /></ProtectedRoute>} />
      <Route path="/login" element={<p>login page</p>} />
    </Routes></AuthProvider></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Завершить сессию 1' }));
    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(getCurrentUser).toHaveBeenCalledTimes(2);
  });

  it('refreshes the list when the selected session was rotated or revoked elsewhere', async () => {
    const user = userEvent.setup();
    const getSessions = vi.spyOn(mockAuthService, 'getSessions').mockResolvedValueOnce([{
      id: 'rotated-session', createdAt: '2026-01-01T00:00:00.000Z', lastUsedAt: null, expiresAt: 1760000000,
      revokedAt: null, revocationReason: null, userAgent: 'Old browser session',
    }]).mockResolvedValueOnce([]);
    vi.spyOn(mockAuthService, 'revokeSession').mockRejectedValue(new Error('not found'));

    render(<MemoryRouter initialEntries={['/sessions']}><AuthProvider authService={mockAuthService}><Routes>
      <Route path="/sessions" element={<ProtectedRoute><SessionsPage /></ProtectedRoute>} />
      <Route path="/login" element={<p>login page</p>} />
    </Routes></AuthProvider></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: 'Завершить сессию 1' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Сессия уже завершена. Список обновлён.');
    expect(screen.getByText('Активных сессий нет.')).toBeInTheDocument();
    expect(getSessions).toHaveBeenCalledTimes(2);
  });
});
