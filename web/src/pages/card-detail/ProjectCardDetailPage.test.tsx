import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProjectCardDetailPage } from './ProjectCardDetailPage';

afterEach(() => vi.unstubAllGlobals());

it('shows project requirements and omits unsafe external links', async () => {
  const project = { id: 9, owner_id: 2, title: 'Team project', description: 'Build a great product', status: 'open', created_at: '', updated_at: '', skills: [{ skill_id: 2, weight: 3 }], role_ids: [1], kind: 'company', work_format: 'hybrid', commitment: 'part_time', website_url: 'javascript:alert(1)', logo_url: 'https://tracker.example/logo.png', visibility: 'published' };
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const body = url.pathname.endsWith('/auth/web/refresh') ? { access_token: 'token', csrf_token: 'csrf' }
      : url.pathname.endsWith('/projects/9') ? project
        : url.pathname.endsWith('/roles') ? [{ id: 1, name: 'Designer' }]
          : url.pathname.endsWith('/skills') ? [{ id: 2, name: 'Figma' }] : [];
    return new Response(JSON.stringify(body), { status: 200 });
  }));
  render(<MemoryRouter initialEntries={['/projects/9']}><Routes><Route path="/projects/:projectId" element={<ProjectCardDetailPage />} /><Route path="/feed" element={<h1>Feed</h1>} /></Routes></MemoryRouter>);

  expect(await screen.findByRole('heading', { name: 'Team project' })).toBeInTheDocument();
  expect(screen.getByText('Build a great product')).toBeInTheDocument();
  expect(screen.getByText('Designer')).toBeInTheDocument();
  expect(screen.getByText('Figma')).toBeInTheDocument();
  expect(screen.getByText('Частичная занятость')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Открыть сайт проекта' })).not.toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'Логотип Team project' })).not.toBeInTheDocument();
});
