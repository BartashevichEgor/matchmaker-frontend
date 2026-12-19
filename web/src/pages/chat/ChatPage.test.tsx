import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const chat = vi.hoisted(() => {
  const connection = { send: vi.fn((_id: string, _body: string) => true), markRead: vi.fn((_id?: number) => true), reconnect: vi.fn(), close: vi.fn() };
  return {
    listConversations: vi.fn(), listMessages: vi.fn(), markRead: vi.fn(), sendMessage: vi.fn(),
    connectChatSocket: vi.fn((_matchId: number, _onEvent: (event: any) => void, _onStatus: (status: string) => void, _onError: (error: any) => void) => connection),
    onEvent: null as null | ((event: any) => void), connection,
    ChatClientError: class ChatClientError extends Error { constructor(public status: number, message: string) { super(message); } },
  };
});
const auth = vi.hoisted(() => ({ useAuth: vi.fn(() => ({ user: { id: '3' } })) }));
vi.mock('../../app/providers/AuthProvider', () => ({ useAuth: auth.useAuth }));
vi.mock('../../shared/lib/api/chat-client', () => ({
  ...chat,
  connectChatSocket: (...args: any[]) => {
    chat.connectChatSocket(args[0], args[1], args[2], args[3]);
    chat.onEvent = args[1];
    args[2]('connected');
    return chat.connection;
  },
}));

import { ChatPage } from './ChatPage';

const conversation = {
  id: 'match:42', match_id: 42, unread_count: 1,
  project: { id: 7, title: 'Команда' },
  candidate: { user_id: 3, display_name: 'Алекс', headline: 'Frontend' },
  last_message: null,
};
const message = {
  id: '10', conversation_id: 'match:42', sender_user_id: 3,
  client_message_id: 'old-1', body: 'Привет', created_at: '2026-11-30T10:00:00.000Z',
};

function renderChat(path = '/chat/42') {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/chat/:matchId" element={<ChatPage />} /><Route path="/login" element={<p>Login</p>} /></Routes></MemoryRouter>);
}

describe('ChatPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chat.connectChatSocket.mockReturnValue(chat.connection);
    chat.onEvent = null;
    chat.connection.send.mockReturnValue(true);
    chat.listConversations.mockResolvedValue([conversation]);
    chat.listMessages.mockResolvedValue({ messages: [message], next_cursor: null, unread_count: 1 });
    chat.markRead.mockResolvedValue({ conversation_id: 'match:42', unread_count: 0 });
  });

  it('keeps direct conversation access authorized', async () => {
    chat.listConversations.mockResolvedValue([]);
    renderChat();

    expect(await screen.findByRole('heading', { name: 'Чат недоступен' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Нет доступа к этому чату.');
    expect(chat.listMessages).not.toHaveBeenCalled();
    expect(chat.connectChatSocket).not.toHaveBeenCalled();
  });

  it('shows the empty conversation state', async () => {
    chat.listMessages.mockResolvedValue({ messages: [], next_cursor: null, unread_count: 0 });
    renderChat();

    expect(await screen.findByText('Сообщений пока нет. Напишите первое сообщение команде.')).toBeInTheDocument();
    expect(screen.queryByText('Чат по мэтчу')).not.toBeInTheDocument();
    expect(screen.queryByText('Групповой чат')).not.toBeInTheDocument();
  });

  it('aligns messages by the authenticated user ID', async () => {
    chat.listMessages.mockResolvedValue({ messages: [
      { ...message, body: 'Моё сообщение', sender_user_id: 3 },
      { ...message, id: '11', client_message_id: 'old-2', body: 'Сообщение собеседника', sender_user_id: 4 },
    ], next_cursor: null, unread_count: 0 });
    renderChat();

    const mine = await screen.findByText('Моё сообщение');
    const theirs = screen.getByText('Сообщение собеседника');
    expect(mine.closest('article')).toHaveClass('chat-message--mine');
    expect(theirs.closest('article')).not.toHaveClass('chat-message--mine');
  });

  it('recovers from a conversation-list failure with retry', async () => {
    const user = userEvent.setup();
    chat.listConversations.mockRejectedValueOnce(new chat.ChatClientError(503, 'Сервис чата временно недоступен.'));
    renderChat();

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервис чата временно недоступен.');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByRole('heading', { name: 'Чат: Команда' })).toBeInTheDocument();
  });

  it('loads history before connecting and sends with the backend event contract', async () => {
    const user = userEvent.setup();
    renderChat();

    expect(await screen.findByText('Привет')).toBeInTheDocument();
    await waitFor(() => expect(chat.connectChatSocket).toHaveBeenCalledWith(42, expect.any(Function), expect.any(Function), expect.any(Function)));
    expect(chat.listMessages).toHaveBeenCalledWith('match:42', undefined, 50, expect.any(AbortSignal));
    expect(chat.markRead).toHaveBeenCalledWith('match:42', expect.any(AbortSignal));
    expect(screen.queryByText(/Непрочитанных/)).not.toBeInTheDocument();
    expect(screen.queryByText('Подключено')).not.toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Сообщение' }), 'Привет!');
    await user.click(screen.getByRole('button', { name: 'Отправить' }));
    expect(chat.connection.send).toHaveBeenCalledWith(expect.any(String), 'Привет!');
    expect(await screen.findByText('Привет!')).toBeInTheDocument();
    expect(screen.getByText('Привет!').closest('article')).toHaveClass('chat-message--mine');
    expect(screen.getByText('Ожидает подтверждения')).toBeInTheDocument();

    const statusChanged = chat.connectChatSocket.mock.calls[0]?.[2];
    act(() => statusChanged?.('disconnected'));
    expect(screen.getByText('Нет соединения')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Переподключить' })).toBeInTheDocument();
    act(() => statusChanged?.('connected'));
    expect(screen.queryByText('Подключено')).not.toBeInTheDocument();
    expect(chat.connection.send).toHaveBeenCalledTimes(2);
    expect(chat.connection.send.mock.calls[1]).toEqual(chat.connection.send.mock.calls[0]);

    const clientMessageId = chat.connection.send.mock.calls[0]?.[0] as string;
    const restReadCallsBeforeAck = chat.markRead.mock.calls.length;
    act(() => chat.onEvent?.({ type: 'message_ack', client_message_id: clientMessageId, duplicate: true, message: { ...message, id: '11', client_message_id: clientMessageId, body: 'Привет!' } }));
    await waitFor(() => expect(screen.queryByText('Ожидает подтверждения')).not.toBeInTheDocument());
    expect(chat.connection.markRead).toHaveBeenCalledWith(11);
    expect(chat.markRead).toHaveBeenCalledTimes(restReadCallsBeforeAck);
  });

  it('renders message text as text and allows reconnect after a disconnect', async () => {
    const user = userEvent.setup();
    chat.listMessages.mockResolvedValue({ messages: [{ ...message, body: '<img src=x onerror=alert(1)>' }], next_cursor: null, unread_count: 0 });
    renderChat();

    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    act(() => chat.connectChatSocket.mock.calls[0]?.[2]?.('disconnected'));
    await user.click(screen.getByRole('button', { name: 'Переподключить' }));
    expect(chat.connection.reconnect).toHaveBeenCalledOnce();
  });
});
