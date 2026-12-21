import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';

Object.defineProperty(window.navigator, 'languages', { configurable: true, value: ['ru-RU'] });

const completeOnboarding = {
	mode: 'developer',
	profile: { exists: true, complete: true, visibility: 'published' },
	project: { exists: true, complete: true, visibility: 'published', status: 'open' },
	next_setup: 'none',
	can_create_project: false,
};

function defaultApiResponse(url: string): Response {
	const path = new URL(url, 'http://localhost').pathname;
	let body: unknown = [];
	if (path.endsWith('/auth/web/refresh')) body = { access_token: 'test-access', csrf_token: 'test-csrf', expires_in: 900 };
	else if (path.endsWith('/onboarding')) body = completeOnboarding;
	else if (path.endsWith('/roles')) body = [{ id: 1, name: 'Developer' }];
	else if (path.endsWith('/skills')) body = [{ id: 1, name: 'TypeScript' }, { id: 2, name: 'React' }];
	else if (path.endsWith('/profiles/me')) body = { id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] };
	else if (path.endsWith('/projects/mine')) body = null;
	return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => Promise.resolve(defaultApiResponse(String(input))))));

function createMemoryStorage(): Storage {
	const values = new Map<string, string>();
	return {
		get length() { return values.size; },
		clear: () => values.clear(),
		getItem: (key) => values.get(key) ?? null,
		key: (index) => [...values.keys()][index] ?? null,
		removeItem: (key) => { values.delete(key); },
		setItem: (key, value) => { values.set(key, String(value)); },
	};
}

// Node 26 no longer exposes jsdom storage by default; use isolated per-test memory storage.
if (!window.localStorage) Object.defineProperty(window, 'localStorage', { configurable: true, value: createMemoryStorage() });
if (!window.sessionStorage) Object.defineProperty(window, 'sessionStorage', { configurable: true, value: createMemoryStorage() });
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: window.localStorage });
Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: window.sessionStorage });

const values = new Map<string, string>();
const storage: Storage = {
  get length() { return values.size; },
  clear: () => values.clear(),
  getItem: (key) => values.get(key) ?? null,
  key: (index) => [...values.keys()][index] ?? null,
  removeItem: (key) => values.delete(key),
  setItem: (key, value) => values.set(key, String(value)),
};
Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });

afterEach(() => {
	window.localStorage.clear();
	window.sessionStorage.clear();
	vi.unstubAllGlobals();
	vi.stubGlobal('fetch', vi.fn((input: RequestInfo | URL) => Promise.resolve(defaultApiResponse(String(input)))));
});
