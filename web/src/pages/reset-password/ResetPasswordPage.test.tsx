import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MockAuthProvider } from '../../test/MockAuthProvider';
import { AppRouter } from '../../app/router';
import { mockAuthService } from '../../shared/lib/auth/mock-auth-service';

describe('ResetPasswordPage', () => {
  beforeEach(() => localStorage.clear());

  it('accepts email from router state and direct entry', async () => {
    const user = userEvent.setup();
    const reset = vi.spyOn(mockAuthService, 'resetPassword').mockResolvedValue(undefined);
    const { unmount } = render(
      <MemoryRouter initialEntries={[{ pathname: '/reset-password', state: { email: 'state@example.com' } }]}>
        <MockAuthProvider><AppRouter /></MockAuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByLabelText('E-mail')).toHaveValue('state@example.com');
    await user.type(screen.getByLabelText('Код из письма'), '123456');
    await user.type(screen.getByLabelText('Новый пароль'), 'password123');
    await user.type(screen.getByLabelText('Повторите пароль'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Изменить пароль' }));
    await waitFor(() => expect(reset).toHaveBeenCalledWith({ email: 'state@example.com', code: '123456', password: 'password123', passwordConfirm: 'password123' }));
    reset.mockRestore();
    unmount();

    const directEntry = render(<MemoryRouter initialEntries={['/reset-password']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    const email = await screen.findByLabelText('E-mail');
    expect(email).toHaveValue('');
    await user.type(email, 'manual@example.com');
    expect(email).toHaveValue('manual@example.com');
    directEntry.unmount();

    render(<MemoryRouter initialEntries={[{ pathname: '/reset-password', state: { email: 'invalid' } }]}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);
    expect(await screen.findByLabelText('E-mail')).toHaveValue('');
  });
});
