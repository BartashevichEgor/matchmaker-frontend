import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CatalogPage } from './catalog/CatalogPage';
import { CreateProfilePage } from './profile/CreateProfilePage';
import { ProfileAvatar } from '../entities/profile/ui/ProfileAvatar';
import { publicProfilePhotoUrl } from '../shared/lib/api/profile-photo-api';

async function selectRole(user: ReturnType<typeof userEvent.setup>, name = 'Developer') {
  const picker = screen.getByRole('combobox', { name: 'Роль в команде *' });
  await user.type(picker, name);
  await user.click(await screen.findByRole('option', { name }));
}

afterEach(() => vi.restoreAllMocks());

describe('profile and catalog interactions', () => {
  it('builds public photo URLs from API paths without credentials', () => {
    expect(publicProfilePhotoUrl('/profiles/7/avatar')).toBe('http://localhost:8000/api/v1/profiles/7/avatar');
    expect(publicProfilePhotoUrl(null)).toBeUndefined();
  });

  it('falls back to initials when the profile image fails to load', () => {
    render(<ProfileAvatar name="Алина Петрова" src="/broken-photo.jpg" />);
    fireEvent.error(screen.getByRole('img', { name: 'Алина Петрова' }).querySelector('img')!);

    expect(screen.getByRole('img', { name: 'Алина Петрова' })).toHaveTextContent('АП');
  });

  it('shows an actionable error and keeps the user on step one when required names are missing', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input), 'http://localhost').pathname;
      if (path.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (path.endsWith('/profiles/me')) return new Response(JSON.stringify({ id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] }), { status: 200 });
      if (path.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Developer' }]), { status: 200 });
      if (path.endsWith('/skills')) return new Response(JSON.stringify([{ id: 10, name: 'SQL' }]), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);
    await screen.findByLabelText('Имя *');
    expect(screen.queryByText('Что означают роли?')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await selectRole(user);
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));

    expect(screen.getByText('Шаг 1 из 2 · Основное')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Заполните имя, фамилию и роль, чтобы продолжить.');

    await user.type(screen.getByLabelText('Имя *'), 'Анна');
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    expect(screen.getByText('Шаг 1 из 2 · Основное')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Заполните обязательное поле «О себе», чтобы продолжить.');
    expect(document.activeElement).toBe(screen.getByLabelText('О себе *'));
  });

  it('creates a custom profile role and saves its canonical role ID', async () => {
    const user = userEvent.setup();
    const profile = { id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (url.pathname.endsWith('/roles') && init?.method === 'POST') return new Response(JSON.stringify({ id: 22, name: 'SDET' }), { status: 200 });
      if (url.pathname.endsWith('/roles')) return new Response(JSON.stringify([]), { status: 200 });
      if (url.pathname.endsWith('/skills') && init?.method === 'POST') return new Response(JSON.stringify({ id: 70, name: 'Test automation' }), { status: 200 });
      if (url.pathname.endsWith('/skills')) return new Response(JSON.stringify([]), { status: 200 });
      if (url.pathname.endsWith('/profiles/me')) return new Response(JSON.stringify(profile), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter><CreateProfilePage /></MemoryRouter>);
    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await user.type(screen.getByLabelText('О себе *'), 'Ищу команду для нового проекта.');
    const rolePicker = screen.getByRole('combobox', { name: 'Роль в команде *' });
    await user.type(rolePicker, 'SDET');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «SDET»' }));
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    const skillPicker = screen.getByRole('combobox', { name: /Поиск и добавление навыков/i });
    await user.type(skillPicker, 'Test automation');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «Test automation»' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить профиль' }));

    await waitFor(() => {
      const roleRequest = fetchMock.mock.calls.find(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/roles') && init?.method === 'POST');
      const profileRequest = fetchMock.mock.calls.find(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me') && init?.method === 'PATCH');
      expect(JSON.parse(String(roleRequest?.[1]?.body))).toEqual({ name: 'SDET' });
      expect(JSON.parse(String(profileRequest?.[1]?.body))).toMatchObject({ role_id: 22, skills: [{ skill_id: 70, level: 3 }] });
    });
  });

  it('offers secure profile photo upload and keeps initials as fallback', async () => {
    const user = userEvent.setup();

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);

    await screen.findByLabelText('Имя *');
    await user.click(screen.getByRole('button', { name: 'Фото профиля (необязательно)' }));
    expect(screen.getByLabelText('Загрузить фото профиля')).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
    expect(screen.getByText('JPEG, PNG или WebP · до 5 МБ')).toBeInTheDocument();
    expect(screen.getByRole('img')).toBeInTheDocument();
  });

  it('waits for crop confirmation before uploading a profile photo', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 600, height: 400, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null as never);
    render(<MemoryRouter><CreateProfilePage /></MemoryRouter>);
    await screen.findByLabelText('Имя *');
    await user.click(screen.getByRole('button', { name: 'Фото профиля (необязательно)' }));
    await user.upload(screen.getByLabelText('Загрузить фото профиля'), new File(['photo'], 'photo.png', { type: 'image/png' }));

    expect(await screen.findByRole('dialog', { name: 'Настройте фото профиля' })).toBeInTheDocument();
    expect(vi.mocked(fetch).mock.calls.some(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me/avatar') && init?.method === 'PUT')).toBe(false);
  });

  it('keeps the existing avatar visible when replacement upload fails', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 600, height: 400, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({ clearRect: vi.fn(), drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: '#fff' } as unknown as CanvasRenderingContext2D));
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(new Blob(['cropped'], { type: 'image/jpeg' })));
    const createObjectUrl = vi.fn().mockReturnValue('blob:existing-profile-photo');
    const TestURL = class extends URL {};
    Object.defineProperties(TestURL, {
      createObjectURL: { configurable: true, value: createObjectUrl },
      revokeObjectURL: { configurable: true, value: vi.fn() },
    });
    vi.stubGlobal('URL', TestURL);
    const profile = { id: 7, user_id: 7, username: 'tester', first_name: 'Анна', last_name: 'Иванова', bio: 'Профиль', birth_date: null, github_url: null, experience: '', interests: '', role_id: 3, visibility: 'published', work_format: 'remote', skills: [], has_photo: true };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (url.pathname.endsWith('/profiles/me/avatar') && init?.method === 'PUT') return new Response(JSON.stringify({ detail: 'upload failed' }), { status: 500 });
      if (url.pathname.endsWith('/profiles/me/avatar')) return new Response(new Blob(['existing'], { type: 'image/jpeg' }), { status: 200, headers: { 'Content-Type': 'image/jpeg' } });
      if (url.pathname.endsWith('/profiles/me')) return new Response(JSON.stringify(profile), { status: 200 });
      if (url.pathname.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Backend' }]), { status: 200 });
      if (url.pathname.endsWith('/skills')) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter><CreateProfilePage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Фото профиля (необязательно)' }));
    const avatar = await screen.findByRole('img', { name: 'Анна Иванова' });
    await waitFor(() => expect(avatar.querySelector('img')).toHaveAttribute('src', 'blob:existing-profile-photo'));
    await user.upload(screen.getByLabelText('Загрузить фото профиля'), new File(['replacement'], 'replacement.png', { type: 'image/png' }));
    await user.click(await screen.findByRole('button', { name: 'Применить фото' }));

    await waitFor(() => expect(screen.getAllByRole('alert').some((alert) => alert.textContent?.includes('Сервер временно недоступен'))).toBe(true));
    expect(screen.getByRole('img', { name: 'Анна Иванова' }).querySelector('img')).toHaveAttribute('src', 'blob:existing-profile-photo');
    expect(fetchMock.mock.calls.filter(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me/avatar') && init?.method === 'PUT')).toHaveLength(1);
    expect(createObjectUrl).toHaveBeenCalledOnce();
  });

  it('replaces and deletes the selected profile photo', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 600, height: 400, close: vi.fn() }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({ clearRect: vi.fn(), drawImage: vi.fn(), fillRect: vi.fn(), fillStyle: '#fff' } as unknown as CanvasRenderingContext2D));
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(new Blob(['cropped'], { type: 'image/jpeg' })));
    const createObjectUrl = vi.fn().mockReturnValueOnce('blob:old-profile-photo').mockReturnValueOnce('blob:new-profile-photo');
    const revokeObjectUrl = vi.fn();
    const TestURL = class extends URL {};
    Object.defineProperties(TestURL, {
      createObjectURL: { configurable: true, value: createObjectUrl },
      revokeObjectURL: { configurable: true, value: revokeObjectUrl },
    });
    vi.stubGlobal('URL', TestURL);
    const profile = { id: 7, user_id: 7, username: 'tester', first_name: 'Анна', last_name: 'Иванова', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: 3, visibility: 'published', work_format: 'remote', skills: [], has_photo: true };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (url.pathname.endsWith('/profiles/me/avatar') && init?.method === 'PUT') return new Response(null, { status: 204 });
      if (url.pathname.endsWith('/profiles/me/avatar') && init?.method === 'DELETE') return new Response(null, { status: 204 });
      if (url.pathname.endsWith('/profiles/me/avatar')) return new Response(new Blob(['photo'], { type: 'image/jpeg' }), { status: 200, headers: { 'Content-Type': 'image/jpeg' } });
      if (url.pathname.endsWith('/profiles/me')) return new Response(JSON.stringify(profile), { status: 200 });
      if (url.pathname.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Backend' }]), { status: 200 });
      if (url.pathname.endsWith('/skills')) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter><CreateProfilePage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Фото профиля (необязательно)' }));
    const avatar = await screen.findByRole('img', { name: 'Анна Иванова' });
    await waitFor(() => expect(avatar.querySelector('img')).toHaveAttribute('src', 'blob:old-profile-photo'));

    await user.upload(screen.getByLabelText('Загрузить фото профиля'), new File(['replacement'], 'replacement.png', { type: 'image/png' }));
    await user.click(await screen.findByRole('button', { name: 'Применить фото' }));
    await waitFor(() => expect(avatar.querySelector('img')).toHaveAttribute('src', 'blob:new-profile-photo'));
    expect(fetchMock.mock.calls.some(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me/avatar') && init?.method === 'PUT')).toBe(true);
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:old-profile-photo');

    await user.click(screen.getByRole('button', { name: 'Удалить фото' }));
    await waitFor(() => expect(avatar.querySelector('img')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Удалить фото' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me/avatar') && init?.method === 'DELETE')).toBe(true);
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:new-profile-photo');
  });

  it('rejects photo files over the client size limit', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><CreateProfilePage /></MemoryRouter>);
    await screen.findByLabelText('Имя *');
    await user.click(screen.getByRole('button', { name: 'Фото профиля (необязательно)' }));
    const file = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' });

    await user.upload(screen.getByLabelText('Загрузить фото профиля'), file);

    expect(screen.getByRole('alert')).toHaveTextContent('Размер файла должен быть не больше 5 МБ.');
  });

  it.each([
    ['sql', 'SQL', 10],
    ['  rEaCt  ', 'React', 12],
    ['POSTGRESQL', 'PostgreSQL', 13],
  ])('maps typed %s to canonical skill %s by exact case-insensitive match', async (typedSkill, canonicalName, skillId) => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const path = new URL(String(input), 'http://localhost').pathname;
      if (path.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (path.endsWith('/profiles/me')) {
        if (_init?.method === 'PATCH') return new Response(JSON.stringify({}), { status: 200 });
        return new Response(JSON.stringify({ id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] }), { status: 200 });
      }
      if (path.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Developer' }]), { status: 200 });
      if (path.endsWith('/skills')) {
        const catalog = [{ id: 10, name: 'SQL' }, { id: 11, name: 'SQLite' }, { id: 12, name: 'React' }, { id: 13, name: 'PostgreSQL' }];
        const query = new URL(String(input), 'http://localhost').searchParams.get('q')?.trim().toLocaleLowerCase();
        return new Response(JSON.stringify(query ? catalog.filter((skill) => skill.name.toLocaleLowerCase().includes(query)) : catalog), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);
    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await selectRole(user);
    await user.type(screen.getByLabelText('О себе *'), 'Тестовый профиль для проверки интерфейса.');
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    await user.type(screen.getByRole('combobox', { name: 'Поиск и добавление навыков' }), typedSkill);
    await user.click(await screen.findByRole('option', { name: canonicalName }));

    expect(screen.getByRole('button', { name: `Удалить навык ${canonicalName}` })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сохранить профиль' }));

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me') && init?.method === 'PATCH');
      expect(request).toBeDefined();
      expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ first_name: 'Анна', skills: [{ skill_id: skillId, level: 3 }] });
    });
    expect(fetchMock.mock.calls.some(([input]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me/skills'))).toBe(false);
  });

  it('does not duplicate a saved skill outside the initial catalog page', async () => {
    const user = userEvent.setup();
    const existingSkill = { id: 999, name: 'Legacy Skill' };
    const catalogPage = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, name: `Skill ${index + 1}` }));
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (url.pathname.endsWith('/profiles/me') && init?.method === 'PATCH') return new Response(JSON.stringify({}), { status: 200 });
      if (url.pathname.endsWith('/profiles/me')) return new Response(JSON.stringify({ id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [{ skill_id: existingSkill.id, level: 2 }] }), { status: 200 });
      if (url.pathname.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Developer' }]), { status: 200 });
      if (url.pathname.endsWith('/skills')) {
        const query = url.searchParams.get('q')?.trim();
        return new Response(JSON.stringify(query ? [existingSkill] : catalogPage), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);
    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await selectRole(user);
    await user.type(screen.getByLabelText('О себе *'), 'Описание профиля');
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    await user.type(screen.getByRole('combobox', { name: 'Поиск и добавление навыков' }), 'Legacy');
    await user.click(await screen.findByRole('option', { name: 'Legacy Skill' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить профиль' }));

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me') && init?.method === 'PATCH');
      const skills = JSON.parse(String(request?.[1]?.body)).skills as { skill_id: number }[];
      expect(skills.map((skill) => skill.skill_id)).toEqual([existingSkill.id]);
    });
  });

  it('adds a previously absent skill before saving the profile', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input), 'http://localhost').pathname;
      if (path.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (path.endsWith('/profiles/me')) return new Response(JSON.stringify({ id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] }), { status: 200 });
      if (path.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Developer' }]), { status: 200 });
      if (path.endsWith('/skills') && init?.method === 'POST') return new Response(JSON.stringify({ id: 15, name: 'SQL Server' }), { status: 200 });
      if (path.endsWith('/skills')) {
        const catalog = [{ id: 10, name: 'SQL' }, { id: 11, name: 'SQLite' }];
        const query = new URL(String(input), 'http://localhost').searchParams.get('q')?.trim().toLocaleLowerCase();
        return new Response(JSON.stringify(query ? catalog.filter((skill) => skill.name.toLocaleLowerCase().includes(query)) : catalog), { status: 200 });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);
    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await selectRole(user);
    await user.type(screen.getByLabelText('О себе *'), 'Описание профиля');
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    expect(screen.queryByLabelText('Видимость профиля')).not.toBeInTheDocument();
    await user.type(screen.getByRole('combobox', { name: 'Поиск и добавление навыков' }), 'sqlserver');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «sqlserver»' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить профиль' }));

    await waitFor(() => {
      const createRequest = fetchMock.mock.calls.find(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/skills') && init?.method === 'POST');
      const saveRequest = fetchMock.mock.calls.find(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me') && init?.method === 'PATCH');
      expect(createRequest).toBeDefined();
      expect(saveRequest).toBeDefined();
      expect(JSON.parse(String(saveRequest?.[1]?.body))).toMatchObject({ skills: [{ skill_id: 15, level: 3 }] });
    });
  });

  it('shows a recoverable error and stays on the form when the combined profile PATCH fails', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (url.pathname.endsWith('/profiles/me') && init?.method === 'PATCH') return new Response(JSON.stringify({ detail: 'private server detail' }), { status: 500 });
      if (url.pathname.endsWith('/profiles/me')) return new Response(JSON.stringify({ id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] }), { status: 200 });
      if (url.pathname.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Developer' }]), { status: 200 });
      if (url.pathname.endsWith('/skills')) return new Response(JSON.stringify([{ id: 10, name: 'SQL' }]), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><Routes>
      <Route path="/profile/create" element={<CreateProfilePage />} />
      <Route path="/profile" element={<p>Анкета сохранена</p>} />
    </Routes></MemoryRouter>);
    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await selectRole(user);
    await user.type(screen.getByLabelText('О себе *'), 'Описание профиля');
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    await user.type(screen.getByRole('combobox', { name: 'Поиск и добавление навыков' }), 'SQL');
    await user.click(await screen.findByRole('option', { name: 'SQL' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить профиль' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер временно недоступен');
    expect(screen.queryByText('private server detail')).not.toBeInTheDocument();
    expect(screen.queryByText('Анкета сохранена')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me') && init?.method === 'PATCH')).toHaveLength(1);
    expect(fetchMock.mock.calls.some(([input]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me/skills'))).toBe(false);
  });

  it('updates profile initials and removes a skill from the profile form', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/profile/create?step=1']}>
        <CreateProfilePage />
      </MemoryRouter>,
    );

    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.click(screen.getByRole('button', { name: 'Фото профиля (необязательно)' }));
    expect(screen.getByRole('img', { name: 'Анна' })).toHaveTextContent('А');

    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    expect(screen.getByRole('img', { name: 'Анна Иванова' })).toHaveTextContent('АИ');
    await selectRole(user);
    await user.type(screen.getByLabelText('О себе *'), 'Описание профиля');

    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    await user.type(screen.getByRole('combobox', { name: 'Поиск и добавление навыков' }), 'React');
    await user.click(await screen.findByRole('option', { name: 'React' }));
    expect(screen.getByRole('button', { name: 'Удалить навык React' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Удалить навык React' }));
    expect(screen.queryByRole('button', { name: 'Удалить навык React' })).not.toBeInTheDocument();
  });

  it('saves a custom skill ID on the profile and changes work format by keyboard', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (url.pathname.endsWith('/profiles/me') && init?.method === 'PATCH') return new Response(JSON.stringify({}), { status: 200 });
      if (url.pathname.endsWith('/profiles/me')) return new Response(JSON.stringify({ id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] }), { status: 200 });
      if (url.pathname.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Developer' }]), { status: 200 });
      if (url.pathname.endsWith('/skills') && init?.method === 'POST') return new Response(JSON.stringify({ id: 99, name: 'Rust' }), { status: 200 });
      if (url.pathname.endsWith('/skills')) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);
    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await selectRole(user);
    await user.type(screen.getByLabelText('О себе *'), 'Описание профиля');
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));

    expect(screen.getByLabelText('Опыт работы')).toBeInTheDocument();
    expect(screen.getByLabelText('Дата рождения')).toBeInTheDocument();
    expect(screen.getByLabelText('Интересы')).toBeInTheDocument();
    const workFormatAccordion = screen.getByRole('button', { name: 'Формат работы' });
    workFormatAccordion.focus();
    await user.keyboard('{Enter}');
    const remote = screen.getByRole('radio', { name: /Удалённо/ });
    remote.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: /Гибрид/ })).toBeChecked();

    const picker = screen.getByRole('combobox', { name: 'Поиск и добавление навыков' });
    await user.type(picker, 'Rust');
    await user.click(await screen.findByRole('option', { name: '＋ Добавить «Rust»' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить профиль' }));

    await waitFor(() => {
      const createRequest = fetchMock.mock.calls.find(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/skills') && init?.method === 'POST');
      const saveRequest = fetchMock.mock.calls.find(([input, init]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me') && init?.method === 'PATCH');
      expect(createRequest).toBeDefined();
      expect(saveRequest).toBeDefined();
      expect(JSON.parse(String(createRequest?.[1]?.body))).toEqual({ name: 'Rust' });
      expect(JSON.parse(String(saveRequest?.[1]?.body))).toMatchObject({
        visibility: 'published',
        first_name: 'Анна',
        last_name: 'Иванова',
        bio: 'Описание профиля',
        role_id: 3,
        skills: [{ skill_id: 99, level: 3 }],
        work_format: 'hybrid',
      });
    });
  });

  it('opens the catalog role filter', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Найти проект' })).toBeInTheDocument();
    const roleFilter = screen.getByRole('combobox', { name: 'Роль' });
    expect(roleFilter).toHaveAttribute('aria-expanded', 'false');
    await user.click(roleFilter);
    expect(await screen.findByRole('listbox', { name: 'Роль: результаты поиска' })).toBeVisible();
  });
});
