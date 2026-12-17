import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ProjectsPage } from './ProjectsPage';

const api = vi.hoisted(() => ({ getMyProject: vi.fn(), getProfile: vi.fn(), getRole: vi.fn(), getRoles: vi.fn(), getSkills: vi.fn(), setProjectStatus: vi.fn() }));
const auth = vi.hoisted(() => ({ user: { id: '3' } }));
vi.mock('../../shared/lib/api/cards-api', () => api);
vi.mock('../../app/providers/AuthProvider', () => ({ useAuth: () => auth }));
vi.mock('../../shared/lib/api/profile-photo-api', () => ({ getOwnProfilePhoto: vi.fn() }));

const profile = {
  id: 3, user_id: 3, username: 'owner', first_name: 'Alex', last_name: 'Manual QA', bio: 'QA engineer',
  birth_date: null, github_url: null, experience: '', interests: '', role_id: 4, visibility: 'published' as const,
  work_format: 'remote' as const, skills: [], has_photo: false,
};

const project = {
  id: 9, owner_id: 3, title: 'API Platform', description: 'Build a platform', status: 'open' as const,
  created_at: '2026-11-15T12:00:00Z', updated_at: '2026-11-15T12:00:00Z', skills: [], role_ids: [],
  kind: 'project' as const, work_format: 'remote' as const, commitment: 'flexible' as const,
  website_url: null, logo_url: null, visibility: 'published' as const,
};

describe('ProjectsPage lifecycle actions', () => {
  beforeEach(() => {
    api.getMyProject.mockReset().mockResolvedValue(project);
    api.getProfile.mockReset().mockResolvedValue(profile);
    api.getRole.mockReset();
    api.getRoles.mockReset().mockResolvedValue([]);
    api.getSkills.mockReset().mockResolvedValue([]);
    api.setProjectStatus.mockReset();
    auth.user = { id: '3' };
  });

  it('lets the owner deactivate the project card and reflects the returned state', async () => {
    const user = userEvent.setup();
    api.setProjectStatus.mockResolvedValue({ ...project, status: 'closed' });
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Деактивировать карточку проекта' }));
    expect(api.setProjectStatus).toHaveBeenCalledWith(9, 'closed');
    expect(await screen.findByText('Карточка неактивна и скрыта из каталога.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Активировать карточку проекта' })).toBeEnabled();
  });

  it('shows a safe message if the status update is denied', async () => {
    const user = userEvent.setup();
    api.setProjectStatus.mockRejectedValue(new Error('Изменение статуса запрещено.'));
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Деактивировать карточку проекта' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Изменение статуса запрещено.');
  });

  it('hides status controls for non-owners and blocked projects', async () => {
    auth.user = { id: '11' };
    const { unmount } = render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'API Platform' });
    expect(screen.queryByRole('button', { name: 'Деактивировать карточку проекта' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Редактировать проект' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Мой профиль' })).not.toBeInTheDocument();
    unmount();
    auth.user = { id: '3' };
    api.getMyProject.mockResolvedValue({ ...project, status: 'blocked' });
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await screen.findByText(/Карточка приостановлена модерацией/);
    expect(screen.queryByRole('button', { name: 'Активировать карточку проекта' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Деактивировать карточку проекта' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Редактировать проект' })).not.toBeInTheDocument();
  });

  it('shows project requirements and a route back to the profile', async () => {
    api.getMyProject.mockResolvedValue({ ...project, role_ids: [4], skills: [{ skill_id: 5, weight: 3 }], website_url: 'https://example.com', logo_url: '/media/projects/8/logo.png', commitment: 'part_time' });
    api.getRoles.mockResolvedValue([{ id: 4, name: 'Designer' }]);
    api.getSkills.mockResolvedValue([{ id: 5, name: 'Figma' }]);
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'API Platform' });
    expect(screen.getAllByText('Designer')).toHaveLength(2);
    expect(screen.getByText('Build a platform')).toBeInTheDocument();
    expect(screen.getByText('Проект · Удалённо')).toBeInTheDocument();
    expect(screen.getByText('Figma')).toBeInTheDocument();
    expect(screen.getByText('Частичная занятость')).toBeInTheDocument();
    expect(screen.getByText('Карточка активна и видна в каталоге.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Мой профиль' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('link', { name: 'https://example.com/' })).toHaveAttribute('href', 'https://example.com/');
    expect(screen.getByRole('button', { name: 'Деактивировать карточку проекта' })).toHaveClass('project-status-action--deactivate');
    expect(screen.getByRole('img', { name: 'Логотип API Platform' })).toHaveAttribute('src', 'http://localhost:8000/media/projects/8/logo.png');
  });

  it('shares owner identity and profile/project links', async () => {
    api.getRoles.mockResolvedValue([{ id: 4, name: 'Manual QA' }]);
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);

    await screen.findByRole('heading', { name: 'Alex Manual QA' });
    expect(screen.getByText('@owner')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Избранное/ })).toHaveAttribute('href', '/favorites');
    expect(screen.getByRole('link', { name: 'Редактировать проект' })).toHaveAttribute('href', '/projects/create?edit=1');
    expect(screen.getByRole('link', { name: 'Мой профиль' })).toHaveAttribute('href', '/profile');
  });

  it('guides a hidden legacy card to edit-and-publish without an activate action', async () => {
    api.getMyProject.mockResolvedValue({ ...project, visibility: 'hidden' });
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await screen.findByText(/Карточка не опубликована/);
    expect(screen.getByRole('link', { name: 'Редактировать и опубликовать' })).toHaveAttribute('href', '/projects/create?edit=1');
    expect(screen.queryByRole('button', { name: 'Активировать карточку проекта' })).not.toBeInTheDocument();
  });
});
