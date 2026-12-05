import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MockAuthProvider } from '../../test/MockAuthProvider';
import { AppRouter } from '../../app/router';
import { mockAuthService } from '../../shared/lib/auth/mock-auth-service';

describe('VerifyEmailPage', () => {
  beforeEach(() => localStorage.clear());

  it('uses safe router state and confirms with a code only', async () => {
    const user = userEvent.setup();
    const verify = vi.spyOn(mockAuthService, 'verifyEmail').mockResolvedValue(undefined);
    const verifyLink = vi.spyOn(mockAuthService, 'verifyEmailLink');
    render(
      <MemoryRouter initialEntries={[{ pathname: '/verify-email', state: { email: 'person@example.com', mode: 'project' } }]}>
        <MockAuthProvider><AppRouter /></MockAuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText(/на person@example.com/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Код подтверждения')).toBeInTheDocument();
    expect(screen.queryByText(/проверяем ссылку/i)).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Код подтверждения'), '123456');
    await user.click(screen.getByRole('button', { name: 'Подтвердить e-mail' }));
    await waitFor(() => expect(verify).toHaveBeenCalledWith('person@example.com', '123456'));
    expect(verifyLink).not.toHaveBeenCalled();
    verify.mockRestore();
    verifyLink.mockRestore();
  });

  it('asks for email on direct entry', async () => {
    render(<MemoryRouter initialEntries={['/verify-email']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Подтвердить e-mail' })).toBeDisabled();
  });

  it('asks for email when router state contains an invalid address', async () => {
    render(<MemoryRouter initialEntries={[{ pathname: '/verify-email', state: { email: 'invalid', mode: 'other' } }]}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument();
    expect(screen.queryByText(/на invalid/i)).not.toBeInTheDocument();
  });
});
