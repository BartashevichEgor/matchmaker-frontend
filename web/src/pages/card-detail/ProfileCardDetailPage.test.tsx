import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfileCardDetailPage } from './ProfileCardDetailPage';

afterEach(() => vi.unstubAllGlobals());

it('loads a complete public profile and accepts only an internal return path', async () => {
  const user = userEvent.setup();
  const profile = { user_id: 42, username: 'ada', first_name: 'Ada', last_name: 'Lovelace', bio: 'Builds software', github_url: 'https://github.com/ada', experience: 'Analytical engine', interests: 'Math', role_id: 1, work_format: 'remote', skills: [{ skill_id: 2, level: 5 }], avatar_url: null };
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const body = url.pathname.endsWith('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' }
      : url.pathname.endsWith('/profiles/42') ? profile
        : url.pathname.endsWith('/roles') ? [{ id: 1, name: 'Engineer' }]
          : url.pathname.endsWith('/skills') ? [{ id: 2, name: 'Rust' }] : [];
    return new Response(JSON.stringify(body), { status: 200 });
  }));
  render(<MemoryRouter initialEntries={[{ pathname: '/profiles/42', state: { from: 'https://evil.example' } }]}><Routes><Route path="/profiles/:userId" element={<ProfileCardDetailPage />} /><Route path="/feed" element={<h1>Feed</h1>} /></Routes></MemoryRouter>);

  expect(await screen.findByRole('heading', { name: 'Ada Lovelace' })).toBeInTheDocument();
  expect(screen.getByText('Builds software')).toBeInTheDocument();
  expect(screen.getByText('Analytical engine')).toBeInTheDocument();
  expect(screen.getByText('Math')).toBeInTheDocument();
  expect(screen.getByText('Rust · 5/5')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Открыть GitHub' })).toHaveAttribute('rel', 'noopener noreferrer');
  await user.click(screen.getByRole('link', { name: '← Назад' }));
  expect(await screen.findByRole('heading', { name: 'Feed' })).toBeInTheDocument();
});
