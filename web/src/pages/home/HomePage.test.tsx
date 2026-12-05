import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRouter } from '../../app/router';
import { MockAuthProvider } from '../../test/MockAuthProvider';

describe('HomePage', () => {
  it('sends anonymous visitors from root to login', async () => {
    render(<MemoryRouter initialEntries={['/']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
  });
});
