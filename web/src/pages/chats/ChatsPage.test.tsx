import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const chat = vi.hoisted(() => ({
  listConversations: vi.fn(),
  useOnlineBroadcast: vi.fn(),
  ChatClientError: class ChatClientError extends Error { constructor(public status: number, message: string) { super(message); } },
}));
vi.mock('../../shared/lib/api/chat-client', () => chat);
vi.mock('../../app/providers/OnlineBroadcastProvider', () => ({ useOnlineBroadcast: chat.useOnlineBroadcast }));
vi.mock('../../shared/lib/api/cards-api', () => ({
  getMyProject: vi.fn(), getProfiles: vi.fn(), getProjects: vi.fn(), getRecommendedCandidates: vi.fn(),
  getRecommendedProjects: vi.fn(), getRoles: vi.fn(), getSkills: vi.fn(),
}));
import * as catalogApi from '../../shared/lib/api/cards-api';
import { ChatsPage } from './ChatsPage';

const conversation = {
  id: 'match:42', match_id: 42, unread_count: 2,
  project: { id: 7, title: 'QA Companion' },
  candidate: { user_id: 3, display_name: 'Алекс', headline: 'Manual QA' },
  last_message: { id: '10', conversation_id: 'match:42', sender_user_id: 3, client_message_id: 'm-10', body: 'Проверил новую сборку', created_at: '2026-11-30T10:00:00.000Z' },
};

function renderPage() {
  return render(<MemoryRouter initialEntries={['/chats']}><Routes><Route path="/chats" element={<ChatsPage />} /><Route path="/login" element={<p>Login Page</p>} /></Routes></MemoryRouter>);
}

describe('ChatsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chat.useOnlineBroadcast.mockReturnValue(null);
    chat.listConversations.mockResolvedValue([conversation]);
  });

  it('shows loading, empty, and retry states', async () => {
    let resolveList!: (value: unknown[]) => void;
    chat.listConversations.mockReturnValueOnce(new Promise((resolve) => { resolveList = resolve; }));
    const { unmount } = renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Загружаем чаты');
    resolveList([]);
    expect(await screen.findByText('Пока нет чатов')).toBeInTheDocument();
    unmount();

    chat.listConversations.mockRejectedValueOnce(new Error('failed')).mockResolvedValueOnce([conversation]);
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось загрузить чаты');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByRole('link', { name: /QA Companion/i })).toHaveAttribute('href', '/chat/42');
  });

  it('returns to login when the chat service rejects an expired session', async () => {
    chat.listConversations.mockRejectedValueOnce(new chat.ChatClientError(401, 'Сессия завершилась. Войдите снова.'));
    renderPage();
    expect(await screen.findByText('Login Page')).toBeInTheDocument();
  });

  it('shows conversation context and unread count', async () => {
    renderPage();
    const link = await screen.findByRole('link', { name: /QA Companion/i });
    expect(link).toHaveAttribute('href', '/chat/42');
    expect(link).toHaveTextContent('Алекс');
    expect(link).toHaveTextContent('Manual QA');
    expect(link).toHaveTextContent('Проверил новую сборку');
    expect(link).toHaveTextContent('2');
    expect(link).toHaveAccessibleName(/QA Companion.*Алекс.*2 непрочитанных/i);
  });

  it('shows the broadcast link without an online count in the inbox', async () => {
    chat.useOnlineBroadcast.mockReturnValue({ userId: 1, status: 'connected', onlineCount: 1 });
    renderPage();
    expect(await screen.findByRole('link', { name: 'Общая рассылка' })).toHaveAttribute('href', '/chats/broadcast');
    expect(screen.queryByText(/В сети/)).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /QA Companion/i })).toBeInTheDocument();
  });

  it('searches only inbox conversations', async () => {
    chat.listConversations.mockResolvedValue([conversation, {
      ...conversation, id: 'match:43', match_id: 43,
      project: { id: 8, title: 'Mobile App' }, candidate: { user_id: 4, display_name: 'Саша', headline: 'iOS' },
    }]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByText('QA Companion');
    await user.type(screen.getByRole('searchbox', { name: 'Поиск по чатам' }), 'mobile');
    expect(screen.getByText('Mobile App')).toBeInTheDocument();
    expect(screen.queryByText('QA Companion')).not.toBeInTheDocument();
    expect(chat.listConversations).toHaveBeenCalledTimes(1);
    Object.values(catalogApi).forEach((apiCall) => expect(apiCall).not.toHaveBeenCalled());
    expect(screen.getByRole('link', { name: /Mobile App/i })).toHaveAttribute('href', '/chat/43');
  });
});
