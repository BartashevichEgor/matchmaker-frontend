import { describe, expect, it } from 'vitest';
import { resolveChatUrl } from './chat-client';

describe('resolveChatUrl', () => {
  it('uses the same host with ws for local and HTTP deployments', () => {
    expect(resolveChatUrl('', 'http://localhost:5173/chat/42')).toBe('ws://localhost:5173/chat/ws');
  });

  it('uses secure WebSocket when the page uses HTTPS', () => {
    expect(resolveChatUrl('', 'https://matchmaker.example/chat/42')).toBe('wss://matchmaker.example/chat/ws');
  });

  it('preserves an explicitly configured WebSocket URL', () => {
    expect(resolveChatUrl('wss://chat.example/ws', 'https://matchmaker.example/')).toBe('wss://chat.example/ws');
  });
});
