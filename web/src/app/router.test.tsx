import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRouter } from './router';
import { MockAuthProvider } from '../test/MockAuthProvider';

const chatMock = vi.hoisted(() => ({
  listConversations: vi.fn(), listMessages: vi.fn(), markRead: vi.fn(), sendMessage: vi.fn(),
  connectChatSocket: vi.fn(),
}));
vi.mock('../shared/lib/api/chat-client', () => ({
  ...chatMock,
  ChatClientError: class ChatClientError extends Error { constructor(public status: number, message: string) { super(message); } },
}));

describe('AppRouter', () => {
  beforeEach(() => {
    localStorage.clear();
    chatMock.listConversations.mockResolvedValue([{ id: 'match:4', match_id: 4, unread_count: 0, last_message: null, project: { id: 1, title: 'Команда' }, candidate: { user_id: 2, display_name: 'User', headline: null } }]);
    chatMock.listMessages.mockResolvedValue({ messages: [], next_cursor: null, unread_count: 0 });
    chatMock.markRead.mockResolvedValue({ conversation_id: 'match:4', unread_count: 0 });
    chatMock.connectChatSocket.mockImplementation((...args: any[]) => {
      args[2]?.('connected');
      return { send: vi.fn(), markRead: vi.fn(), reconnect: vi.fn(), close: vi.fn() };
    });
  });

  it('routes anonymous root to login after auth initialization', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('main', { name: 'Загрузка приложения' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Вход' })).toBeInTheDocument());
  });

  it('routes authenticated root to the catalog after auth initialization', async () => {
    setAuthenticatedUser();
    render(<MemoryRouter initialEntries={['/']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Найти проект' })).toBeInTheDocument());
  });

  it('renders the login page on /login', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Вход' })).toBeInTheDocument());
  });

  it('renders the register page on /register', async () => {
    render(
      <MemoryRouter initialEntries={['/register']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Регистрация' })).toBeInTheDocument());
  });

  it.each([
    ['/forgot-password', 'Сброс пароля'],
    ['/reset-password', 'Новый пароль'],
  ])('renders the public auth page at %s', async (path, heading) => {
    render(<MemoryRouter initialEntries={[path]}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument());
  });

  it('renders the catalog on /feed for an authenticated user', async () => {
    setAuthenticatedUser();
    render(
      <MemoryRouter initialEntries={['/feed']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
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
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: /Чат/i })).toBeInTheDocument());
    expect(screen.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Matchmaker' })).toHaveAttribute('href', '/feed');
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Чат: Команда' })).toBeInTheDocument());
    expect(screen.getByRole('textbox', { name: 'Сообщение' })).toBeInTheDocument();
  });

  it('protects the chats inbox and renders it for an authenticated user', async () => {
    setAuthenticatedUser();
    render(<MemoryRouter initialEntries={['/chats']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Чаты' })).toBeInTheDocument());
    expect(screen.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Основная навигация' })).getByRole('link', { name: 'Chats' })).toHaveAttribute('aria-current', 'page');
  });

  it('redirects anonymous users away from the chats inbox', async () => {
    render(<MemoryRouter initialEntries={['/chats']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
  });

  it.each([
    ['/projects', 'Мой проект'],
    ['/profile', 'Мой профиль'],
    ['/matches', 'Мэтчи'],
    ['/notifications', 'Уведомления'],
    ['/sessions', 'Активные сессии'],
  ])('renders the protected page for %s', async (path, heading) => {
    setAuthenticatedUser();
    render(
      <MemoryRouter initialEntries={[path]}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument());
    expect(screen.getByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Matchmaker' })).toHaveAttribute('href', '/feed');
  });

  it('renders the public 404 page on unknown routes', async () => {
    render(
      <MemoryRouter initialEntries={['/unknown']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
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
