import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CatalogPage } from './catalog/CatalogPage';
import { CreateProfilePage } from './profile/CreateProfilePage';

describe('profile and catalog interactions', () => {
  it('profileEditorDoesNotOfferPhotoUpload', async () => {
    const user = userEvent.setup();

    render(<MemoryRouter initialEntries={['/profile/create?step=1']}><CreateProfilePage /></MemoryRouter>);

    await user.type(await screen.findByLabelText('Имя *'), 'Анна');
    await user.click(screen.getByRole('button', { name: 'Фото и описание профиля' }));
    expect(screen.queryByRole('button', { name: 'Добавить фото' })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Инициалы профиля' })).toHaveTextContent('А');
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
    expect(screen.getByRole('img', { name: 'Инициалы профиля' })).toHaveTextContent('А');

    await user.type(screen.getByLabelText('Фамилия *'), 'Иванова');
    expect(screen.getByRole('img', { name: 'Инициалы профиля' })).toHaveTextContent('АИ');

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
