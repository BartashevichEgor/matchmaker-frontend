import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiClientError } from '../../shared/lib/api-client';
import { NotificationsPage } from './NotificationsPage';

const api = vi.hoisted(() => ({
  getNotifications: vi.fn(),
  getUnreadCount: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
  NOTIFICATIONS_UPDATED_EVENT: 'matchmaker:notifications-updated',
}));
vi.mock('../../shared/lib/api/matching-api', () => api);

const notification = {
  id: 5,
  type: 'match_created' as const,
  payload: { match_id: 42, project_id: 9, project_title: 'API Platform' },
  created_at: '2026-11-15T12:00:00Z',
  read_at: null,
};

describe('NotificationsPage', () => {
  beforeEach(() => {
    api.getNotifications.mockReset();
    api.getUnreadCount.mockReset();
    api.markAllNotificationsRead.mockReset();
    api.markNotificationRead.mockReset();
    api.getNotifications.mockResolvedValue([notification]);
    api.getUnreadCount.mockResolvedValue({ unread_count: 1 });
    api.markNotificationRead.mockResolvedValue({ ...notification, read_at: '2026-11-15T12:05:00Z' });
    api.markAllNotificationsRead.mockResolvedValue({ message: 'Notifications marked as read.' });
  });

  it('marks a notification read and links its match to chat', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><NotificationsPage /></MemoryRouter>);

    expect(await screen.findByText('API Platform')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Открыть чат' })).toHaveAttribute('href', '/chat/42');
    await user.click(screen.getByRole('button', { name: 'Прочитано' }));

    expect(api.markNotificationRead).toHaveBeenCalledWith(5);
    expect(await screen.findByText('Прочитано')).toBeInTheDocument();
  });

  it('marks all visible notifications read', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><NotificationsPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Прочитать все' }));

    expect(api.markAllNotificationsRead).toHaveBeenCalledOnce();
    expect(await screen.findByText('Прочитано')).toBeInTheDocument();
  });

  it('shows an empty state when the user has no notifications', async () => {
    api.getNotifications.mockResolvedValue([]);
    api.getUnreadCount.mockResolvedValue({ unread_count: 0 });
    render(<MemoryRouter><NotificationsPage /></MemoryRouter>);
    expect(await screen.findByText('Новых уведомлений пока нет.')).toBeInTheDocument();
  });

  it('shows project membership notifications for the owner', async () => {
    api.getNotifications.mockResolvedValue([{
      id: 6,
      type: 'project_joined',
      payload: { project_id: 9, project_title: 'API Platform', candidate_id: 7 },
      created_at: '2026-11-16T12:00:00Z',
      read_at: null,
    }]);
    render(<MemoryRouter><NotificationsPage /></MemoryRouter>);

    expect(await screen.findByRole('heading', { name: 'Новый участник проекта' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Мой проект' })).toHaveAttribute('href', '/projects');
  });

  it('redirects to login when the API reports an expired session', async () => {
    api.getNotifications.mockRejectedValue(new ApiClientError(401, 'Сессия завершена.'));
    render(<MemoryRouter initialEntries={['/notifications']}><Routes>
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/login" element={<h1>Вход</h1>} />
    </Routes></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
  });
});
