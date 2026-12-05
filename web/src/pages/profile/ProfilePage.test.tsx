import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../app/providers/AuthProvider';
import { ProtectedRoute } from '../../app/providers/ProtectedRoute';
import type { AuthService } from '../../shared/lib/auth/auth-types';
import { ProfilePage } from './ProfilePage';

describe('ProfilePage', () => {
  it('logs out and navigates to registration', async () => {
    const user = userEvent.setup();
    const authService: AuthService = {
      getCurrentUser: vi.fn().mockResolvedValue({
        id: 'user-1',
        username: 'veronika',
        email: 'test@example.com',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
      login: vi.fn(),
      register: vi.fn(),
      verifyEmail: vi.fn(),
      verifyEmailLink: vi.fn(),
      resendVerification: vi.fn(),
      requestPasswordReset: vi.fn(),
      resetPassword: vi.fn(),
      getSessions: vi.fn().mockResolvedValue([]),
      revokeSession: vi.fn(),
      logoutAll: vi.fn(),
      logout: vi.fn().mockResolvedValue(undefined),
    };

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <AuthProvider authService={authService}>
          <Routes>
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route path="/register" element={<div>Register Page</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('link', { name: 'Редактировать профиль' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Мой проект' })).toHaveAttribute('href', '/projects');
    expect(screen.getByRole('link', { name: /Избранное/ })).toHaveAttribute('href', '/favorites');
    expect(document.querySelector('.profile-card__username')).toHaveTextContent('@veronika');
    expect(screen.queryByRole('link', { name: 'Активные сессии' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Выйти из профиля' }));

    await waitFor(() => expect(screen.getByText('Register Page')).toBeInTheDocument());
    expect(authService.logout).toHaveBeenCalledOnce();
  });
});
