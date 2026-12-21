import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { MockAuthProvider } from '../../test/MockAuthProvider';
import { ProtectedRoute } from '../../app/providers/ProtectedRoute';
import type { AuthService } from '../../shared/lib/auth/auth-types';

const notificationApi = vi.hoisted(() => ({ getUnreadCount: vi.fn() }));
vi.mock('../../shared/lib/api/matching-api', () => ({ getUnreadCount: notificationApi.getUnreadCount, NOTIFICATIONS_UPDATED_EVENT: 'matchmaker:notifications-updated' }));

// Мокаем сервис аутентификации, чтобы инициализация происходила синхронно
vi.mock('../../shared/lib/auth/mock-auth-service', () => ({
  mockAuthService: {
    getCurrentUser: vi.fn().mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
    }),
    login: vi.fn().mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
    }),
    register: vi.fn().mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
    }),
    logout: vi.fn().mockResolvedValue(undefined),
  },
}));

describe('AppLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    notificationApi.getUnreadCount.mockResolvedValue({ unread_count: 0 });
    localStorage.clear();
  });

  async function renderAppLayout(childElement: React.ReactElement) {
    await act(async () => {
      render(
        <MemoryRouter initialEntries={['/feed']}>
          <MockAuthProvider>
            <Routes>
              <Route path="/feed" element={<AppLayout />}>
                <Route index element={childElement} />
              </Route>
              <Route path="/login" element={<div>Login Page</div>} />
              <Route path="/" element={<div>Home Page</div>} />
            </Routes>
          </MockAuthProvider>
        </MemoryRouter>,
      );
    });
  }

  it('renders navigation and the compact header brand when user is authenticated', async () => {
    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    expect(await screen.findByRole('navigation', { name: 'Основная навигация' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Matchmaker' })).toHaveAttribute('href', '/feed');
    const sidebarNavigation = screen.getByRole('navigation', { name: 'Основная навигация' });
    expect(sidebarNavigation).toBeInTheDocument();
    expect(within(sidebarNavigation).getByRole('link', { name: 'Каталог' })).toBeInTheDocument();
    expect(within(sidebarNavigation).getByRole('link', { name: 'Профиль' })).toBeInTheDocument();
    expect(within(sidebarNavigation).getByRole('link', { name: 'Мэтчи' })).toBeInTheDocument();
    expect(within(sidebarNavigation).getByRole('link', { name: 'Чаты' })).toHaveAttribute('href', '/chats');
    const notificationsLink = within(sidebarNavigation).getByRole('link', { name: 'Уведомления' });
    expect(notificationsLink).toBeInTheDocument();
    expect(notificationsLink.querySelectorAll('.sidebar-icon path')).toHaveLength(2);
    expect(within(sidebarNavigation).getByRole('link', { name: 'Избранное' })).toBeInTheDocument();
    expect(within(sidebarNavigation).getByRole('link', { name: 'Каталог' })).toHaveAttribute('aria-current', 'page');
    expect(within(sidebarNavigation).getByRole('link', { name: 'Избранное' }).querySelector('svg path'))
      .toHaveAttribute('d', 'M7 3.75h10A1.75 1.75 0 0 1 18.75 5.5v15L12 16.25l-6.75 4.25v-15A1.75 1.75 0 0 1 7 3.75Z');
  });

  it('shows the unread count in the notifications navigation', async () => {
    notificationApi.getUnreadCount.mockResolvedValue({ unread_count: 4 });
    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    const sidebar = screen.getByRole('navigation', { name: 'Основная навигация' });
    expect(await within(sidebar).findByRole('link', { name: 'Уведомления, 4 непрочитанных' })).toBeInTheDocument();
    const mobileNavigation = screen.getByRole('navigation', { name: 'Мобильная навигация' });
    const mobileNotifications = await within(mobileNavigation).findByRole('link', { name: 'Уведомления, 4 непрочитанных' });
    expect(mobileNotifications.querySelector('.notification-badge')).toHaveClass('notification-badge--dot');
    expect(mobileNotifications.querySelector('.notification-badge')).toBeEmptyDOMElement();
  });

  it('does not render a notification badge when there are no unread notifications', async () => {
    notificationApi.getUnreadCount.mockResolvedValue({ unread_count: 0 });
    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    const mobileNavigation = screen.getByRole('navigation', { name: 'Мобильная навигация' });
    const notifications = await within(mobileNavigation).findByRole('link', { name: 'Уведомления' });
    expect(notifications.querySelector('.notification-badge')).toBeNull();
  });

  it('renders logout button when user is authenticated', async () => {
    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    expect(await screen.findByRole('button', { name: 'Выйти' })).toBeInTheDocument();
  });

  it('places the language switch below the sidebar copy and switches languages', async () => {
    const user = userEvent.setup();
    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    const sidebar = screen.getByRole('complementary', { name: 'Боковая навигация' });
    const copy = within(sidebar).getByText(/Люди, навыки и проекты/);
    const selector = within(sidebar).getByRole('button', { name: 'RU — сменить язык на английский' });
    expect(copy.nextElementSibling).toBe(selector);

    await user.click(selector);
    expect(within(sidebar).getByRole('button', { name: 'EN — Switch to Russian' })).toBe(selector);
    await user.click(selector);
  });

  it('opens and closes the mobile menu', async () => {
    const user = userEvent.setup();
    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    const mobileNavigation = screen.getByRole('navigation', { name: 'Мобильная навигация' });
    const menuButton = within(mobileNavigation).getByRole('button', { name: 'Открыть меню' });
    expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await user.click(menuButton);

    expect(within(mobileNavigation).getByRole('button', { name: 'Закрыть меню' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('complementary', { name: 'Боковая навигация' })).toHaveClass('app-sidebar--open');

    await user.click(screen.getByRole('button', { name: 'Закрыть боковое меню' }));

    expect(within(mobileNavigation).getByRole('button', { name: 'Открыть меню' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('renders Outlet for children when user is authenticated', async () => {
    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    expect(await screen.findByTestId('child-content')).toBeInTheDocument();
  });

  it('logout delegates to the auth service', async () => {
    const user = userEvent.setup();
    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    const logoutButton = await screen.findByRole('button', { name: 'Выйти' });
    await user.click(logoutButton);

    const { mockAuthService } = await import('../../shared/lib/auth/mock-auth-service');
    expect(mockAuthService.logout).toHaveBeenCalled();
  });

  it('shows a logout error instead of creating an unhandled rejection', async () => {
    const user = userEvent.setup();
    const { mockAuthService } = await import('../../shared/lib/auth/mock-auth-service');
    vi.mocked(mockAuthService.logout).mockRejectedValueOnce(new Error('logout failed'));

    await renderAppLayout(<div data-testid="child-content">Child content</div>);

    await user.click(await screen.findByRole('button', { name: 'Выйти' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Не удалось выйти/i);
  });

  it('redirects to login after a successful logout in the protected router', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/feed']}>
        <MockAuthProvider>
          <Routes>
            <Route
              path="/feed"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<div>Feed content</div>} />
            </Route>
            <Route path="/login" element={<div>Login Page</div>} />
          </Routes>
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await user.click(await screen.findByRole('button', { name: 'Выйти' }));

    await waitFor(() => expect(screen.getByText('Login Page')).toBeInTheDocument());
  });
});
