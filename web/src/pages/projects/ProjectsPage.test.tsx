import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ProjectsPage } from './ProjectsPage';

const api = vi.hoisted(() => ({ getMyProject: vi.fn(), getRoles: vi.fn(), getSkills: vi.fn(), setProjectStatus: vi.fn() }));
const auth = vi.hoisted(() => ({ user: { id: '3' } }));
vi.mock('../../shared/lib/api/cards-api', () => api);
vi.mock('../../app/providers/AuthProvider', () => ({ useAuth: () => auth }));

const project = {
  id: 9, owner_id: 3, title: 'API Platform', description: 'Build a platform', status: 'open' as const,
  created_at: '2026-11-15T12:00:00Z', updated_at: '2026-11-15T12:00:00Z', skills: [], role_ids: [],
  kind: 'project' as const, work_format: 'remote' as const, commitment: 'flexible' as const,
  website_url: null, logo_url: null, visibility: 'published' as const,
};

describe('ProjectsPage lifecycle actions', () => {
  beforeEach(() => {
    api.getMyProject.mockReset().mockResolvedValue(project);
    api.getRoles.mockReset().mockResolvedValue([]);
    api.getSkills.mockReset().mockResolvedValue([]);
    api.setProjectStatus.mockReset();
    auth.user = { id: '3' };
  });

  it('lets the owner close the project and reflects the returned status', async () => {
    const user = userEvent.setup();
    api.setProjectStatus.mockResolvedValue({ ...project, status: 'closed' });
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Закрыть проект' }));
    expect(api.setProjectStatus).toHaveBeenCalledWith(9, 'closed');
    expect(await screen.findByText(/Статус: closed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Открыть проект' })).toBeEnabled();
  });

  it('shows a safe message if the status update is denied', async () => {
    const user = userEvent.setup();
    api.setProjectStatus.mockRejectedValue(new Error('Изменение статуса запрещено.'));
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Закрыть проект' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Изменение статуса запрещено.');
  });

  it('hides status controls for non-owners and blocked projects', async () => {
    auth.user = { id: '11' };
    const { unmount } = render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await screen.findByRole('heading', { name: 'API Platform' });
    expect(screen.queryByRole('button', { name: 'Закрыть проект' })).not.toBeInTheDocument();
    unmount();
    auth.user = { id: '3' };
    api.getMyProject.mockResolvedValue({ ...project, status: 'blocked' });
    render(<MemoryRouter><ProjectsPage /></MemoryRouter>);
    await screen.findByText(/Статус: blocked/);
    expect(screen.queryByRole('button', { name: 'Открыть проект' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Закрыть проект' })).not.toBeInTheDocument();
  });
});
