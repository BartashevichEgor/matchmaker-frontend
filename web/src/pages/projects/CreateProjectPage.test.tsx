import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CreateProjectPage } from './CreateProjectPage';

const existingProject = { id: 8, owner_id: 1, title: 'Existing project', description: 'An existing project card.', status: 'open', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-02T00:00:00Z', skills: [], role_ids: [1], kind: 'company', work_format: 'hybrid', commitment: 'part_time', website_url: 'https://example.com', logo_url: null, visibility: 'published' };

function stubProjectApi(mine: unknown, createStatus = 201) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/auth/web/refresh')) return json({ access_token: 'token', csrf_token: 'csrf' });
    if (url.pathname.endsWith('/projects/mine')) return json(mine);
    if (url.pathname.endsWith('/roles')) return json([{ id: 1, name: 'Designer' }]);
    if (url.pathname.endsWith('/skills')) return json([{ id: 2, name: 'Figma' }]);
    if (url.pathname.endsWith('/projects') && createStatus === 409) return json({ detail: 'Conflict' }, 409);
    return json(existingProject, createStatus);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('CreateProjectPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('prevents a second project create action when one already exists', async () => {
    stubProjectApi(existingProject);
    render(<MemoryRouter><CreateProjectPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Карточка проекта уже создана' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Сохранить проект' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Редактировать' })).toHaveAttribute('href', '/projects/create?edit=1');
  });

  it('retries project form loading after a temporary API failure', async () => {
    let failMineOnce = true;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith('/auth/web/refresh')) return json({ access_token: 'token', csrf_token: 'csrf' });
      if (url.pathname.endsWith('/projects/mine') && failMineOnce) {
        failMineOnce = false;
        return json({ detail: 'internal detail' }, 503);
      }
      if (url.pathname.endsWith('/projects/mine')) return json(null);
      if (url.pathname.endsWith('/roles')) return json([{ id: 1, name: 'Designer' }]);
      if (url.pathname.endsWith('/skills')) return json([{ id: 2, name: 'Figma' }]);
      return json(existingProject);
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<MemoryRouter><CreateProjectPage /></MemoryRouter>);

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер временно недоступен');
    expect(screen.getByRole('alert')).not.toHaveTextContent('internal detail');
    await user.click(screen.getByRole('button', { name: 'Повторить' }));
    expect(await screen.findByLabelText('Название *')).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([input]) => String(input).endsWith('/projects/mine'))).toHaveLength(2);
  });

  it('shows a safe conflict message if a concurrent create wins', async () => {
    const user = userEvent.setup();
    const fetchMock = stubProjectApi(null, 409);
    render(<MemoryRouter><CreateProjectPage /></MemoryRouter>);
    await user.type(await screen.findByLabelText('Название *'), 'New project');
    await user.type(screen.getByLabelText('Описание *'), 'A project that has enough details.');
    await user.click(screen.getByLabelText('Designer'));
    await user.click(screen.getByRole('button', { name: 'Сохранить проект' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('У аккаунта уже есть карточка проекта');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/projects'), expect.objectContaining({ method: 'POST' })));
  });
});
