import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  listConversations: vi.fn(), sendMessage: vi.fn(),
  ChatClientError: class extends Error { constructor(public status: number, message: string) { super(message); } },
}));
vi.mock('../../shared/lib/api/chat-client', () => api);
vi.mock('../../app/providers/AuthProvider', () => ({ useAuth: () => ({ user: { id: '1' } }) }));
import { ProjectBroadcastPage } from './ProjectBroadcastPage';

const conversation = (id: number, owner: number, name: string) => ({
  id: 'match:' + id, match_id: id, project: { id: 7, title: 'Team', owner_id: owner },
  candidate: { user_id: id, display_name: name, headline: null }, last_message: null, unread_count: 0,
});

describe('project broadcast', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.listConversations.mockResolvedValue([
      conversation(2, 1, 'Анна'), conversation(3, 1, 'Борис'), conversation(4, 9, 'Чужой'),
    ]);
    api.sendMessage.mockResolvedValue({});
  });

  it('sends only to selected project members and retries failed sends with the same ID', async () => {
    api.sendMessage.mockImplementationOnce(async () => ({})).mockRejectedValueOnce(new Error('offline'));
    const user = userEvent.setup();
    render(<MemoryRouter><ProjectBroadcastPage /></MemoryRouter>);
    await screen.findByText('Анна');
    expect(screen.queryByText('Чужой')).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Анна/ }));
    await user.click(screen.getByRole('checkbox', { name: /Борис/ }));
    await user.click(screen.getByRole('button', { name: 'Написать сообщение (2)' }));
    await user.type(screen.getByRole('textbox', { name: 'Сообщение' }), 'Привет');
    await user.click(screen.getByRole('button', { name: 'Отправить (2)' }));
    await screen.findByRole('alert');
    const failedCall = api.sendMessage.mock.calls[1]!;
    expect(screen.getByRole('textbox', { name: 'Сообщение' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Повторить отправку' }));
    await screen.findByRole('heading', { name: 'Рассылка отправлена' });
    expect(api.sendMessage).toHaveBeenCalledTimes(3);
    expect(api.sendMessage.mock.calls[2]).toEqual(failedCall);
    expect(api.sendMessage.mock.calls[0]?.[1]).not.toBe(failedCall[1]);
  });

  it('requires a recipient and a message before sending', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ProjectBroadcastPage /></MemoryRouter>);
    await screen.findByText('Анна');
    expect(screen.getByRole('button', { name: /Написать сообщение/ })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /Анна/ }));
    await user.click(screen.getByRole('button', { name: /Написать сообщение/ }));
    expect(screen.getByRole('button', { name: 'Отправить (1)' })).toBeDisabled();
    expect(api.sendMessage).not.toHaveBeenCalled();
    await waitFor(() => expect(api.listConversations).toHaveBeenCalledOnce());
  });
});
