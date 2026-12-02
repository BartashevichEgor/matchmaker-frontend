import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { OnboardingRedirect } from './OnboardingRedirect';

function renderAt(path: string, nextSetup: 'profile' | 'project' | 'none') {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.includes('/auth/web/refresh')
      ? { access_token: 'token', csrf_token: 'csrf' }
      : { mode: 'developer', profile: { exists: false, complete: false, visibility: null }, project: { exists: false, complete: false, visibility: null }, next_setup: nextSetup, can_create_project: true };
    return new Response(JSON.stringify(body), { status: 200 });
  }));
  return render(<MemoryRouter initialEntries={[path]}><OnboardingRedirect><Routes>
    <Route path="/feed" element={<p>Каталог</p>} />
    <Route path="/profile/create" element={<p>Создание профиля</p>} />
    <Route path="/projects/create" element={<p>Создание проекта</p>} />
  </Routes></OnboardingRedirect></MemoryRouter>);
}

describe('OnboardingRedirect', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('routes incomplete developer setup to the profile form', async () => {
    renderAt('/feed', 'profile');
    expect(await screen.findByText('Создание профиля')).toBeInTheDocument();
  });

  it('routes incomplete project setup to the project form', async () => {
    renderAt('/feed', 'project');
    expect(await screen.findByText('Создание проекта')).toBeInTheDocument();
  });

  it('keeps completed accounts on the requested page', async () => {
    renderAt('/feed', 'none');
    expect(await screen.findByText('Каталог')).toBeInTheDocument();
  });

  it('reloads onboarding after setup instead of reusing stale state', async () => {
    let onboardingCalls = 0;
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const body = url.includes('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' }
        : onboardingCalls++ === 0
          ? { mode: 'developer', profile: { exists: false, complete: false, visibility: null }, project: { exists: false, complete: false, visibility: null }, next_setup: 'profile', can_create_project: true }
          : { mode: 'developer', profile: { exists: true, complete: true, visibility: 'published' }, project: { exists: false, complete: false, visibility: null }, next_setup: 'none', can_create_project: true };
      return new Response(JSON.stringify(body), { status: 200 });
    }));
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/feed']}><OnboardingRedirect><Routes>
      <Route path="/feed" element={<p>Каталог</p>} />
      <Route path="/profile" element={<p>Профиль после сохранения</p>} />
      <Route path="/profile/create" element={<><p>Форма профиля</p><Link to="/profile">Сохранить профиль</Link></>} />
    </Routes></OnboardingRedirect></MemoryRouter>);
    expect(await screen.findByText('Форма профиля')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Сохранить профиль' }));
    expect(await screen.findByText('Профиль после сохранения')).toBeInTheDocument();
  });
});
