import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const socket = vi.hoisted(() => ({
  connect: vi.fn(), send: vi.fn(), close: vi.fn(),
  event: null as null | ((event: unknown) => void),
  status: null as null | ((status: string) => void),
}));
vi.mock('../../shared/lib/api/broadcast-client', () => ({
  connectBroadcastSocket: (event: (event: unknown) => void, status: (status: string) => void) => {
    socket.event = event;
    socket.status = status;
    socket.connect();
    return { close: socket.close };
  },
  sendBroadcast: socket.send,
}));
import { OnlineBroadcastProvider, mergeBroadcastMessage } from '../../app/providers/OnlineBroadcastProvider';
import { OnlineBroadcastPage } from './OnlineBroadcastPage';

const message = {
  id: 'one', sender_user_id: 1, sender_name: 'Alice', client_message_id: 'client',
  body: 'Привет', created_at: '2026-12-21T12:00:00Z', recipient_count: 1,
};

describe('online broadcast page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socket.send.mockResolvedValue(message);
  });

  it('receives live messages once, sends to online accounts and keeps the feed across navigation', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/chats/broadcast']}>
      <OnlineBroadcastProvider userId="1"><Routes>
        <Route path="/chats/broadcast" element={<OnlineBroadcastPage />} />
        <Route path="/chats" element={<p>Chats</p>} />
      </Routes></OnlineBroadcastProvider>
    </MemoryRouter>);
    const send = screen.getByRole('button', { name: 'Отправить всем онлайн' });
    expect(send).toBeDisabled();
    act(() => { socket.status?.('connected'); socket.event?.({ type: 'presence', online_count: 2 }); });
    await user.type(screen.getByRole('textbox', { name: 'Сообщение' }), 'Привет');
    await user.click(send);
    await screen.findByText('Привет');
    act(() => socket.event?.({ type: 'broadcast_message', message }));
    expect(screen.getAllByText('Привет')).toHaveLength(1);
    expect(socket.send).toHaveBeenCalledWith(expect.any(String), 'Привет');
    await user.click(screen.getByRole('link', { name: /Назад к чатам/ }));
    expect(screen.getByText('Chats')).toBeInTheDocument();
    expect(socket.close).not.toHaveBeenCalled();
  });

  it('reuses the request ID after a failed send and caps the feed', async () => {
    socket.send.mockRejectedValueOnce(new Error('offline'));
    const user = userEvent.setup();
    render(<MemoryRouter><OnlineBroadcastProvider userId="1"><OnlineBroadcastPage /></OnlineBroadcastProvider></MemoryRouter>);
    act(() => { socket.status?.('connected'); socket.event?.({ type: 'presence', online_count: 2 }); });
    await user.type(screen.getByRole('textbox', { name: 'Сообщение' }), 'Привет');
    const send = screen.getByRole('button', { name: 'Отправить всем онлайн' });
    await user.click(send);
    await screen.findByRole('alert');
    await user.click(send);
    await waitFor(() => expect(socket.send).toHaveBeenCalledTimes(2));
    expect(socket.send.mock.calls[0]).toEqual(socket.send.mock.calls[1]);
    let feed = [message];
    for (let i = 0; i < 205; i++) feed = mergeBroadcastMessage(feed, { ...message, id: String(i) });
    expect(feed).toHaveLength(200);
  });
});
