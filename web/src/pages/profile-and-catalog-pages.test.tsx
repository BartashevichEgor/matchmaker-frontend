import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CatalogPage } from './catalog/CatalogPage';
import { CreateProfilePage } from './profile/CreateProfilePage';
import { ProfileAvatar } from '../entities/profile/ui/ProfileAvatar';
import { publicProfilePhotoUrl } from '../shared/lib/api/profile-photo-api';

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

  it('offers secure profile photo upload and keeps initials as fallback', async () => {
    const user = userEvent.setup();

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);

    await screen.findByLabelText('Имя *');
    await user.click(screen.getByRole('button', { name: 'Фото и описание профиля' }));
    expect(screen.getByLabelText('Загрузить фото профиля')).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
    expect(screen.getByText('JPEG, PNG или WebP · до 5 МБ')).toBeInTheDocument();
    expect(screen.getByRole('img')).toBeInTheDocument();
  });

  it('rejects photo files over the client size limit', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><CreateProfilePage /></MemoryRouter>);
    await screen.findByLabelText('Имя *');
    await user.click(screen.getByRole('button', { name: 'Фото и описание профиля' }));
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
      if (path.endsWith('/profiles/me')) return new Response(JSON.stringify({ id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] }), { status: 200 });
      if (path.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Developer' }]), { status: 200 });
      if (path.endsWith('/skills')) return new Response(JSON.stringify([
        { id: 10, name: 'SQL' }, { id: 11, name: 'SQLite' }, { id: 12, name: 'React' }, { id: 13, name: 'PostgreSQL' },
      ]), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);
    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await user.selectOptions(screen.getByLabelText('Роль в команде *'), 'Developer');
    await user.click(screen.getByRole('button', { name: 'Фото и описание профиля' }));
    await user.type(screen.getByLabelText('О себе *'), 'Backend-разработчик');
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    await user.type(screen.getByPlaceholderText('Добавить навык'), typedSkill);
    await user.click(screen.getByRole('button', { name: 'Добавить навык' }));

    expect(screen.getByRole('button', { name: `Удалить навык ${canonicalName}` })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Сохранить профиль' }));

    await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input]) => new URL(String(input), 'http://localhost').pathname.endsWith('/profiles/me/skills'));
      expect(request).toBeDefined();
      expect(JSON.parse(String(request?.[1]?.body))).toEqual({ skills: [{ skill_id: skillId, level: 3 }] });
    });
  });

  it('explains when a typed skill is absent from the catalog instead of dropping it', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input), 'http://localhost').pathname;
      if (path.endsWith('/auth/web/refresh')) return new Response(JSON.stringify({ access_token: 'token', csrf_token: 'csrf' }), { status: 200 });
      if (path.endsWith('/profiles/me')) return new Response(JSON.stringify({ id: 1, user_id: 1, username: 'tester', first_name: '', last_name: '', bio: '', birth_date: null, github_url: null, experience: '', interests: '', role_id: null, visibility: 'draft', work_format: 'remote', skills: [] }), { status: 200 });
      if (path.endsWith('/roles')) return new Response(JSON.stringify([{ id: 3, name: 'Developer' }]), { status: 200 });
      if (path.endsWith('/skills')) return new Response(JSON.stringify([{ id: 10, name: 'SQL' }, { id: 11, name: 'SQLite' }]), { status: 200 });
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);
    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    await user.selectOptions(screen.getByLabelText('Роль в команде *'), 'Developer');
    await user.click(screen.getByRole('button', { name: 'Фото и описание профиля' }));
    await user.type(screen.getByLabelText('О себе *'), 'Описание профиля');
    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    await user.type(screen.getByPlaceholderText('Добавить навык'), 'sqlserver');
    await user.click(screen.getByRole('button', { name: 'Добавить навык' }));
    await user.click(screen.getByRole('button', { name: 'Сохранить профиль' }));

    expect(screen.getByRole('alert')).toHaveTextContent('не найден в каталоге');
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
    await user.click(screen.getByRole('button', { name: 'Фото и описание профиля' }));
    expect(screen.getByRole('img', { name: 'Анна' })).toHaveTextContent('А');

    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    expect(screen.getByRole('img', { name: 'Анна Иванова' })).toHaveTextContent('АИ');

    await user.click(screen.getByRole('button', { name: /Далее: навыки и образование/i }));
    await user.type(screen.getByPlaceholderText('Добавить навык'), 'React');
    await user.click(screen.getByRole('button', { name: 'Добавить навык' }));
    expect(screen.getByRole('button', { name: 'Удалить навык React' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Удалить навык React' }));
    expect(screen.queryByRole('button', { name: 'Удалить навык React' })).not.toBeInTheDocument();
  });

  it('opens the catalog role filter', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Найти проект' })).toBeInTheDocument();
    const roleFilter = screen.getByRole('button', { name: 'Роль' });
    expect(roleFilter).toHaveAttribute('aria-expanded', 'false');
    await user.click(roleFilter);
    expect(screen.getByRole('combobox', { name: 'Роль' })).toBeVisible();
  });
});
