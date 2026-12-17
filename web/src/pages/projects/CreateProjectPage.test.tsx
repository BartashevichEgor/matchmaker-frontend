import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { CreateProjectPage } from './CreateProjectPage';

const existingProject = { id: 8, owner_id: 1, title: 'Existing project', description: 'An existing project card.', status: 'open', created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-02T00:00:00Z', skills: [], role_ids: [1], kind: 'company', work_format: 'hybrid', commitment: 'part_time', website_url: 'https://example.com', logo_url: null, visibility: 'published' };

function stubProjectApi(mine: unknown, createStatus = 201) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith('/auth/web/refresh')) return json({ access_token: 'token', csrf_token: 'csrf' });
    if (url.pathname.endsWith('/projects/mine')) return json(mine);
    if (url.pathname.endsWith('/roles')) {
      if (_init?.method === 'POST') return json({ id: 99, name: 'QA Companion' });
      const roles = [{ id: 1, name: 'Designer' }, { id: 2, name: 'Developer' }];
      const query = url.searchParams.get('q')?.toLocaleLowerCase();
      return json(query ? roles.filter((role) => role.name.toLocaleLowerCase().includes(query)) : roles);
    }
    if (url.pathname.endsWith('/skills')) {
      if (_init?.method === 'POST') return json({ id: 99, name: 'Rust' });
      const skills = [{ id: 2, name: 'Figma' }, { id: 3, name: 'React' }, { id: 999, name: 'Legacy Skill' }];
      const query = url.searchParams.get('q')?.trim().toLocaleLowerCase();
      return json(query ? skills.filter((skill) => skill.name.toLocaleLowerCase().includes(query)) : skills.slice(0, 2));
    }
    if (url.pathname.endsWith('/projects') && createStatus === 409) return json({ detail: 'Conflict' }, 409);
    return json(existingProject, createStatus);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

async function selectSoughtRole(user: ReturnType<typeof userEvent.setup>, name: string) {
  const picker = screen.getByRole('combobox', { name: 'Ищем роли' });
  await user.type(picker, name);
  await user.click(await screen.findByRole('option', { name }));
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

  it('selects multiple sought roles and keeps spacing on the save action', async () => {
    const user = userEvent.setup();
    const fetchMock = stubProjectApi(null);
    render(<MemoryRouter><CreateProjectPage /></MemoryRouter>);

    await user.type(await screen.findByLabelText('Название *'), 'New project');
    await user.type(screen.getByLabelText('Описание *'), 'A project that has enough details.');
    await selectSoughtRole(user, 'Designer');
    await selectSoughtRole(user, 'Developer');
    expect(screen.getByText('Designer')).toBeInTheDocument();
    expect(screen.getByText('Developer')).toBeInTheDocument();

    const saveButton = screen.getByRole('button', { name: 'Сохранить проект' });
    expect(saveButton).toHaveClass('create-project-submit');
    await user.click(saveButton);
    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input, init]) => new URL(String(input)).pathname.endsWith('/projects') && init?.method === 'POST');
      expect(JSON.parse(String(request?.[1]?.body)).role_ids).toEqual([1, 2]);
    });
  });

  it('creates a custom team role and saves its canonical role ID', async () => {
    const user = userEvent.setup();
    const fetchMock = stubProjectApi(null);
    render(<MemoryRouter><CreateProjectPage /></MemoryRouter>);

    await user.type(await screen.findByLabelText('Название *'), 'QA project');
    await user.type(screen.getByLabelText('Описание *'), 'A project that needs QA specialists.');
    const picker = screen.getByRole('combobox', { name: 'Ищем роли' });
    await user.type(picker, 'QA Companion');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «QA Companion»' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить проект' }));

    await waitFor(() => {
      const createRoleRequest = fetchMock.mock.calls.find(([input, init]) => new URL(String(input)).pathname.endsWith('/roles') && init?.method === 'POST');
      const saveProjectRequest = fetchMock.mock.calls.find(([input, init]) => new URL(String(input)).pathname.endsWith('/projects') && init?.method === 'POST');
      expect(JSON.parse(String(createRoleRequest?.[1]?.body))).toEqual({ name: 'QA Companion' });
      expect(JSON.parse(String(saveProjectRequest?.[1]?.body)).role_ids).toEqual([99]);
    });
  });

  it('selects multiple sought roles and keeps spacing on the save action', async () => {
    const user = userEvent.setup();
    const fetchMock = stubProjectApi(null);
    render(<MemoryRouter><CreateProjectPage /></MemoryRouter>);

    await user.type(await screen.findByLabelText('Название *'), 'New project');
    await user.type(screen.getByLabelText('Описание *'), 'A project that has enough details.');
    await selectSoughtRole(user, 'Designer');
    await selectSoughtRole(user, 'Developer');
    expect(screen.getByText('Designer')).toBeInTheDocument();
    expect(screen.getByText('Developer')).toBeInTheDocument();

    const saveButton = screen.getByRole('button', { name: 'Сохранить проект' });
    expect(saveButton).toHaveClass('create-project-submit');
    await user.click(saveButton);
    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input, init]) => new URL(String(input)).pathname.endsWith('/projects') && init?.method === 'POST');
      expect(JSON.parse(String(request?.[1]?.body)).role_ids).toEqual([1, 2]);
    });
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
    await selectSoughtRole(user, 'Designer');
    await user.click(screen.getByRole('button', { name: 'Сохранить проект' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('У аккаунта уже есть карточка проекта');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/projects'), expect.objectContaining({ method: 'POST' })));
  });

  it('keeps saved project skills while searching for and adding another skill', async () => {
    const user = userEvent.setup();
    const project = { ...existingProject, status: 'closed', visibility: 'hidden', skills: [{ skill_id: 2, weight: 3 }] };
    const fetchMock = stubProjectApi(project);
    render(<MemoryRouter initialEntries={['/projects/create?edit=1']}><CreateProjectPage /></MemoryRouter>);

    const picker = await screen.findByRole('combobox', { name: 'Поиск и добавление требуемых навыков' });
    expect(screen.queryByLabelText('Публикация')).not.toBeInTheDocument();
    expect(screen.getByText('Figma')).toBeInTheDocument();
    await user.type(picker, 'react');
    await user.click(await screen.findByRole('option', { name: 'React' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить проект' }));

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input, init]) => new URL(String(input)).pathname.endsWith('/projects/8') && init?.method === 'PUT');
      expect(request).toBeDefined();
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ skills: [{ skill_id: 2, weight: 3 }, { skill_id: 3, weight: 3 }], visibility: 'published' });
      expect(JSON.parse(String(request?.[1]?.body)).status).toBeUndefined();
    });
  });

  it('shows and saves an existing skill found beyond the initial catalog page only once', async () => {
    const user = userEvent.setup();
    const project = { ...existingProject, skills: [{ skill_id: 999, weight: 2 }] };
    const fetchMock = stubProjectApi(project);
    render(<MemoryRouter initialEntries={['/projects/create?edit=1']}><CreateProjectPage /></MemoryRouter>);

    const picker = await screen.findByRole('combobox', { name: 'Поиск и добавление требуемых навыков' });
    await user.type(picker, 'legacy');
    await user.click(await screen.findByRole('option', { name: 'Legacy Skill' }));
    expect(screen.getByText('Legacy Skill')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сохранить проект' }));

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input, init]) => new URL(String(input)).pathname.endsWith('/projects/8') && init?.method === 'PUT');
      expect(JSON.parse(String(request?.[1]?.body)).skills).toEqual([{ skill_id: 999, weight: 3 }]);
    });
  });

  it('saves a custom skill ID as a project requirement and supports keyboard controls', async () => {
    const user = userEvent.setup();
    const fetchMock = stubProjectApi(null);
    render(<MemoryRouter><CreateProjectPage /></MemoryRouter>);

    await user.type(await screen.findByLabelText('Название *'), 'Rust project');
    await user.type(screen.getByLabelText('Описание *'), 'A project that needs Rust developers.');
    await selectSoughtRole(user, 'Designer');
    await selectSoughtRole(user, 'Developer');

    const workFormatAccordion = screen.getByRole('button', { name: 'Формат работы' });
    workFormatAccordion.focus();
    await user.keyboard('{Enter}');
    expect(workFormatAccordion).toHaveAttribute('aria-expanded', 'true');
    const remote = screen.getByRole('radio', { name: /Удалённо/ });
    remote.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: /Гибрид/ })).toBeChecked();

    const picker = screen.getByRole('combobox', { name: 'Поиск и добавление требуемых навыков' });
    await user.type(picker, 'Rust');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «Rust»' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить проект' }));

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input, init]) => new URL(String(input)).pathname.endsWith('/projects') && init?.method === 'POST');
      expect(request).toBeDefined();
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({
        skills: [{ skill_id: 99, weight: 3 }],
        role_ids: [1, 2],
        work_format: 'hybrid',
        visibility: 'published',
      });
    });
  });
});
