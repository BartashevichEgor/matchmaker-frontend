import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  it('describes the current matching flow instead of a future placeholder', () => {
    render(<MemoryRouter><HomePage /></MemoryRouter>);

    expect(screen.getByText(/просматривайте карточки и находите команду/i)).toBeInTheDocument();
    expect(screen.queryByText(/здесь будут вход/i)).not.toBeInTheDocument();
  });
});
