import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRouter } from './router';
import { AuthProvider } from './providers/AuthProvider';

describe('AppRouter', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders the home page on /', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText(/Подбор проектов и людей для совместной работы/i)).toBeInTheDocument());
  });

  it('renders the login page on /login', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Вход' })).toBeInTheDocument());
  });

  it('renders the register page on /register', async () => {
    render(
      <MemoryRouter initialEntries={['/register']}>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Регистрация' })).toBeInTheDocument());
  });

  it('renders the catalog on /feed for an authenticated user', async () => {
    setAuthenticatedUser();
    render(
      <MemoryRouter initialEntries={['/feed']}>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Найти проект' })).toBeInTheDocument());
    expect(screen.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Matchmaker' })).toHaveAttribute('href', '/feed');
    expect(screen.getByText(/Подходят тебе/i)).toBeInTheDocument();
  });

  it('renders the chat screen for an authenticated user', async () => {
    setAuthenticatedUser();
    render(
      <MemoryRouter initialEntries={['/chat/4']}>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: /Чат/i })).toBeInTheDocument());
    expect(screen.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Matchmaker' })).toHaveAttribute('href', '/feed');
    expect(screen.getByRole('heading', { name: 'Чат мэтча #4' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Сообщение' })).toBeInTheDocument();
  });

  it.each([
    ['/projects', 'Мой проект'],
    ['/profile', 'Мой профиль'],
    ['/matches', 'Мэтчи'],
    ['/notifications', 'Уведомления'],
  ])('renders the protected page for %s', async (path, heading) => {
    setAuthenticatedUser();
    render(
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument());
    expect(screen.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Matchmaker' })).toHaveAttribute('href', '/feed');
  });

  it('renders the public 404 page on unknown routes', async () => {
    render(
      <MemoryRouter initialEntries={['/unknown']}>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: /Страница не найдена/i })).toBeInTheDocument());
  });
});

function setAuthenticatedUser() {
  localStorage.setItem(
    'matchmaker:v1:users',
    JSON.stringify([
      { id: 'user-1', email: 'test@example.com', password: 'password123', createdAt: '2026-01-01T00:00:00.000Z' },
    ]),
  );
  localStorage.setItem('matchmaker:v1:session', JSON.stringify({ userId: 'user-1' }));
}
