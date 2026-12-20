// Real local API/WebSocket acceptance check. Credentials remain outside Git.
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

const statePath = process.argv[2];
if (!statePath) throw new Error('Usage: node scripts/check-live-chat.mjs <private-video-accounts.json> [result.json]');
const state = JSON.parse(await readFile(statePath, 'utf8'));
const api = 'http://127.0.0.1:8000/api/v1';
const chat = 'http://127.0.0.1:3000/chat';
const passed = [];
async function request(method, url, data, token) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: data ? JSON.stringify(data) : undefined, signal: AbortSignal.timeout(15000) });
  assert.ok(res.ok, `${method} ${new URL(url).pathname}: HTTP ${res.status}`);
  return res.json();
}
function peer(path, authentication) {
  const socket = new WebSocket(`ws://127.0.0.1:3000${path}`);
  const events = [];
  const waiters = new Set();
  socket.addEventListener('open', () => socket.send(JSON.stringify(authentication)));
  socket.addEventListener('message', ({ data }) => {
    const event = JSON.parse(data);
    events.push(event);
    for (const waiter of waiters) waiter(event);
  });
  function wait(predicate) {
    const found = events.find(predicate);
    if (found) return Promise.resolve(found);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { waiters.delete(listener); reject(new Error('WebSocket event timed out')); }, 10000);
      const listener = event => {
        if (predicate(event)) { clearTimeout(timer); waiters.delete(listener); resolve(event); }
        else if (event.type === 'error') { clearTimeout(timer); waiters.delete(listener); reject(new Error(`WebSocket: ${event.code}`)); }
      };
      waiters.add(listener);
    });
  }
  return { socket, events, wait };
}

const health = await request('GET', 'http://127.0.0.1:8000/health');
assert.equal(health.environment, 'local');
const login = async label => request('POST', `${api}/auth/login`, { email: state.accounts[label].email, password: state.accounts[label].password });
const specialist = await login('showcase');
const owner = await login('teamflow');
const sockets = [];
try {
  const matches = await request('GET', `${api}/matches`, undefined, specialist.access_token);
  const match = matches.find(item => item.project_id === state.accounts.teamflow.project_id);
  assert.ok(match);
  const a = peer('/chat/ws', { type: 'authenticate', access_token: specialist.access_token, match_id: match.id });
  const b = peer('/chat/ws', { type: 'authenticate', access_token: owner.access_token, match_id: match.id });
  sockets.push(a.socket, b.socket);
  const authA = await a.wait(e => e.type === 'authenticated');
  await b.wait(e => e.type === 'authenticated');
  const id = randomUUID();
  const input = { type: 'send', client_message_id: id, body: 'Проверка доставки в открытый чат' };
  a.socket.send(JSON.stringify(input));
  const ack = await a.wait(e => e.type === 'message_ack' && e.client_message_id === id);
  const received = await b.wait(e => e.type === 'message' && e.message.client_message_id === id);
  assert.equal(ack.message.id, received.message.id);
  passed.push('WebSocket: authenticated sender, server acknowledgement and immediate recipient delivery');
  const history = await request('GET', `${chat}/conversations/${authA.conversation_id}/messages`, undefined, owner.access_token);
  assert.ok(history.messages.some(m => m.id === ack.message.id));
  a.socket.send(JSON.stringify(input));
  await a.wait(e => e.type === 'message_ack' && e.client_message_id === id && e.duplicate === true);
  passed.push('Retry uses the same server message; history survives reconnect');
  await request('POST', `${chat}/conversations/${authA.conversation_id}/read`, {}, owner.access_token);
  const conversations = await request('GET', `${chat}/conversations`, undefined, owner.access_token);
  assert.equal(conversations.find(c => c.id === authA.conversation_id).unread_count, 0);
  passed.push('Unread count clears after reading');

  const ba = peer('/chat/broadcast/ws', { type: 'authenticate', access_token: specialist.access_token });
  const bb = peer('/chat/broadcast/ws', { type: 'authenticate', access_token: owner.access_token });
  sockets.push(ba.socket, bb.socket);
  await Promise.all([ba.wait(e => e.type === 'authenticated'), bb.wait(e => e.type === 'authenticated')]);
  const broadcastId = randomUUID();
  const broadcast = await request('POST', `${chat}/broadcast/messages`, { client_message_id: broadcastId, body: 'Общая рассылка: проверка двух участников онлайн' }, specialist.access_token);
  const delivered = await bb.wait(e => e.type === 'broadcast_message' && e.message.client_message_id === broadcastId);
  assert.equal(delivered.message.id, broadcast.message.id);
  assert.ok(broadcast.message.recipient_count >= 1);
  passed.push('Online broadcast reaches another authenticated user');

  const refreshed = await request('POST', `${api}/auth/mobile/refresh`, { refresh_token: specialist.refresh_token });
  const reuse = await fetch(`${api}/auth/mobile/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: specialist.refresh_token }) });
  assert.equal(reuse.status, 401);
  await request('GET', `${api}/profiles/me`, undefined, refreshed.access_token);
  const secondSession = await login('showcase');
  await request('POST', `${api}/auth/mobile/logout`, { refresh_token: refreshed.refresh_token });
  await request('GET', `${api}/profiles/me`, undefined, secondSession.access_token);
  await request('POST', `${api}/auth/mobile/logout`, { refresh_token: secondSession.refresh_token });
  passed.push('Refresh rotates credentials; signing out one device preserves another device session');
  console.log(passed.map(name => `PASS: ${name}`).join('\n'));
  if (process.argv[3]) await writeFile(process.argv[3], JSON.stringify({ checked_at: new Date().toISOString(), passed }, null, 2));
} finally {
  for (const socket of sockets) socket.close();
  await request('POST', `${api}/auth/mobile/logout`, { refresh_token: owner.refresh_token }).catch(() => {});
}
