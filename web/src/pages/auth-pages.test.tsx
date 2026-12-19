import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MockAuthProvider } from '../test/MockAuthProvider';
import { AppRouter } from '../app/router';
import { mockAuthService } from '../shared/lib/auth/mock-auth-service';

beforeEach(() => {
  localStorage.clear();
});

describe('auth pages', () => {
  it('shows the same generic password reset confirmation and sends the email', async () => {
    const user = userEvent.setup();
    const requestReset = vi.spyOn(mockAuthService, 'requestPasswordReset').mockResolvedValue(undefined);
    render(<MemoryRouter initialEntries={['/forgot-password']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);

    expect(await screen.findByRole('heading', { name: 'Сброс пароля' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('E-mail'), 'user@example.com');
    await user.click(screen.getByRole('button', { name: 'Отправить инструкции' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Если для этого адреса требуется сброс пароля');
    expect(screen.getByRole('link', { name: 'Ввести код' })).toBeInTheDocument();
    expect(requestReset).toHaveBeenCalledWith('user@example.com');
    requestReset.mockRestore();
  });

  it('validates reset email before calling the API', async () => {
    const user = userEvent.setup();
    const requestReset = vi.spyOn(mockAuthService, 'requestPasswordReset');
    render(<MemoryRouter initialEntries={['/forgot-password']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);

    await user.type(screen.getByLabelText('E-mail'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Отправить инструкции' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Введите корректный email');
    expect(requestReset).not.toHaveBeenCalled();
    requestReset.mockRestore();
  });

  it('offers the same code-entry continuation for known and unknown addresses without putting data in the URL', async () => {
    const requestReset = vi.spyOn(mockAuthService, 'requestPasswordReset').mockResolvedValue(undefined);
    const submitRequest = async (email: string) => {
      const user = userEvent.setup();
      const view = render(<MemoryRouter initialEntries={['/forgot-password']}><MockAuthProvider><AppRouter /><LocationProbe /></MockAuthProvider></MemoryRouter>);
      await user.type(screen.getByLabelText('E-mail'), email);
      await user.click(screen.getByRole('button', { name: 'Отправить инструкции' }));
      expect(await screen.findByText(/мы отправили письмо с кодом/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /ввести код/i })).toHaveAttribute('href', '/reset-password');
      expect(screen.getByTestId('current-location')).not.toHaveTextContent(email);
      const copy = document.querySelector('.auth-form__notice')?.textContent;
      view.unmount();
      return copy;
    };

    const knownAddressCopy = await submitRequest('known@example.com');
    const unknownAddressCopy = await submitRequest('unknown@example.com');
    expect(unknownAddressCopy).toBe(knownAddressCopy);
    requestReset.mockRestore();
  });

  it('requires a six-digit reset code and validates matching bounded passwords', async () => {
    const user = userEvent.setup();
    const reset = vi.spyOn(mockAuthService, 'resetPassword').mockResolvedValue(undefined);
    render(<MemoryRouter initialEntries={['/reset-password']}><MockAuthProvider><AppRouter /><LocationProbe /></MockAuthProvider></MemoryRouter>);

    await user.type(screen.getByLabelText('E-mail'), 'user@example.com');
    const code = screen.getByLabelText('Код из письма');
    await user.type(code, '123');
    await user.type(screen.getByLabelText('Новый пароль'), 'password123');
    await user.type(screen.getByLabelText('Повторите пароль'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Изменить пароль' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('шестизначный код');
    expect(reset).not.toHaveBeenCalled();

    await user.clear(code);
    await user.type(code, '123456');
    await user.clear(screen.getByLabelText('Повторите пароль'));
    await user.type(screen.getByLabelText('Повторите пароль'), 'different123');
    await user.click(screen.getByRole('button', { name: 'Изменить пароль' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Пароли не совпадают');
    expect(reset).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Новый пароль')).toHaveAttribute('minLength', '8');
    expect(screen.getByLabelText('Новый пароль')).toHaveAttribute('maxLength', '128');

    await user.clear(screen.getByLabelText('Повторите пароль'));
    await user.type(screen.getByLabelText('Повторите пароль'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Изменить пароль' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Вход' })).toBeInTheDocument());
    expect(reset).toHaveBeenCalledWith({ email: 'user@example.com', code: '123456', password: 'password123', passwordConfirm: 'password123' });
    expect(screen.getByTestId('current-location')).not.toHaveTextContent('123456');
    reset.mockRestore();
  });

  it('renders login inside a two-panel auth layout', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('region', { name: 'Презентационная панель' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Matchmaker' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Вход' })).toBeInTheDocument();
    expect(screen.queryByText('Вход', { selector: '.section-badge' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Зарегистрироваться' })).toHaveAttribute('href', '/register');
  });

  it('shows validation errors on the login form', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/login']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /войти/i }));

    expect(screen.getByText(/Введите email/i)).toBeInTheDocument();
  });

  it('does not consume verification tokens from URL query or hash', async () => {
    const verifyLink = vi.spyOn(mockAuthService, 'verifyEmailLink');
    const verifyCode = vi.spyOn(mockAuthService, 'verifyEmail');
    render(
      <MemoryRouter initialEntries={['/verify-email?email=user%40example.com&token=query-secret#email=hash%40example.com&token=hash-secret']}>
        <MockAuthProvider><AppRouter /><LocationProbe /></MockAuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByLabelText('E-mail')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('current-location')).toHaveTextContent('/verify-email'));
    expect(screen.getByTestId('current-location')).not.toHaveTextContent('secret');
    expect(verifyLink).not.toHaveBeenCalled();
    expect(verifyCode).not.toHaveBeenCalled();
    verifyLink.mockRestore();
    verifyCode.mockRestore();
  });

  it('resends verification without exposing whether an email exists', async () => {
    const user = userEvent.setup();
    const resend = vi.spyOn(mockAuthService, 'resendVerification').mockResolvedValue(undefined);
    render(
      <MemoryRouter initialEntries={[{ pathname: '/verify-email', state: { email: 'user@example.com', mode: 'project' } }]}>
        <MockAuthProvider><AppRouter /></MockAuthProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Отправить письмо ещё раз' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Если для этого адреса требуется подтверждение, новое письмо уже отправлено.');
    expect(resend).toHaveBeenCalledWith('user@example.com');
    resend.mockRestore();
  });

  it('shows client validation errors under the corresponding fields', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/login']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/e-?mail/i), 'invalid-email');
    await user.type(screen.getByLabelText(/^пароль$/i), 'short');
    await user.click(screen.getByRole('button', { name: /войти/i }));

    expect(screen.getByLabelText(/e-?mail/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^пароль$/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/Введите корректный email/i)).toBeInTheDocument();
    expect(screen.getByText(/Пароль должен содержать не менее 8 символов/i)).toBeInTheDocument();
    expect(document.querySelector('.auth-form__alert')).not.toBeInTheDocument();
  });

  it('toggles password visibility with an accessible name and state', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/register']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    const password = screen.getByLabelText(/^пароль$/i);
    const showPasswordButtons = screen.getAllByRole('button', { name: 'Показать пароль' });

    expect(showPasswordButtons).toHaveLength(2);
    expect(password).toHaveAttribute('type', 'password');
    expect(showPasswordButtons[0]).toHaveAttribute('aria-pressed', 'false');
    expect(showPasswordButtons[0]).toHaveAttribute('aria-controls', password.id);

    await user.click(showPasswordButtons[0]);

    expect(password).toHaveAttribute('type', 'text');
    const hidePasswordButtons = screen.getAllByRole('button', { name: 'Скрыть пароль' });
    expect(hidePasswordButtons).toHaveLength(1);
    expect(hidePasswordButtons[0]).toHaveAttribute('aria-pressed', 'true');
  });

  it('registers a user and redirects to feed', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/register']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText('Регистрация', { selector: '.section-badge' })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/имя пользователя/i), 'new-user');
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.queryByRole('radio', { name: /оба|both/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /участников в проект/i }));
    await user.type(screen.getByLabelText(/e-?mail/i), 'new@example.com');
    await user.type(screen.getByLabelText(/^пароль$/i), 'password123');
    await user.type(screen.getByLabelText(/подтвердите пароль/i), 'password123');
    await user.click(screen.getByRole('button', { name: /зарегистрироваться/i }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Найти проект' })).toBeInTheDocument());
    expect(JSON.parse(localStorage.getItem('matchmaker:v1:users') ?? '[]')[0].onboardingMode).toBe('project');
  });

  it('requires an explicit registration intent choice', async () => {
    render(<MemoryRouter initialEntries={['/register']}><MockAuthProvider><AppRouter /></MockAuthProvider></MemoryRouter>);

    expect(await screen.findByRole('heading', { name: 'Регистрация' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: 'Команду или проект' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Участников в проект' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
    expect(screen.getByRole('button', { name: 'Зарегистрироваться' })).toBeDisabled();
  });

  it('hands registration email and mode to verification through router state', async () => {
    const user = userEvent.setup();
    vi.spyOn(mockAuthService, 'register').mockResolvedValue({ id: '', email: 'new@example.com', username: 'new-user', createdAt: '2026-01-01T00:00:00.000Z', onboardingMode: 'project' });
    render(<MemoryRouter initialEntries={['/register']}><MockAuthProvider><AppRouter /><LocationProbe /></MockAuthProvider></MemoryRouter>);

    await user.type(await screen.findByLabelText(/имя пользователя/i), 'new-user');
    await user.click(screen.getByRole('radio', { name: /участников в проект/i }));
    await user.type(screen.getByLabelText('E-mail'), 'new@example.com');
    await user.type(screen.getByLabelText(/^пароль$/i), 'password123');
    await user.type(screen.getByLabelText(/подтвердите пароль/i), 'password123');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    expect(await screen.findByText(/на new@example.com/i)).toBeInTheDocument();
    expect(screen.getByTestId('current-location')).toHaveTextContent('/verify-email');
    expect(screen.getByTestId('current-location')).not.toHaveTextContent('new@example.com');
    expect(screen.getByTestId('current-location')).not.toHaveTextContent('mode=');
    vi.mocked(mockAuthService.register).mockRestore();
  });

  it('logs in a returning user and redirects to feed', async () => {
    localStorage.setItem(
      'matchmaker:v1:users',
      JSON.stringify([
        { id: 'user-1', email: 'test@example.com', password: 'password123', createdAt: '2026-01-01T00:00:00.000Z' },
      ]),
    );

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/login']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/e-?mail/i), 'test@example.com');
    await user.type(screen.getByLabelText(/^пароль$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /войти/i }));

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Найти проект' })).toBeInTheDocument());
  });

  it('redirects a user to /feed after login', async () => {
    localStorage.setItem(
      'matchmaker:v1:users',
      JSON.stringify([
        { id: 'user-1', email: 'test@example.com', password: 'password123', createdAt: '2026-01-01T00:00:00.000Z' },
      ]),
    );
    const user = userEvent.setup();

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/login',
            state: { from: { pathname: '/chat/abc', search: '?tab=info', hash: '#messages' } },
          },
        ]}
      >
        <MockAuthProvider>
          <AppRouter />
          <LocationProbe />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/e-?mail/i), 'test@example.com');
    await user.type(screen.getByLabelText(/^пароль$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /войти/i }));

    await waitFor(() => expect(screen.getByText(/Подходят тебе/i)).toBeInTheDocument());
    expect(screen.getByTestId('current-location')).toHaveTextContent('/feed');
  });

  it('redirects an authenticated user away from the login page', async () => {
    localStorage.setItem(
      'matchmaker:v1:users',
      JSON.stringify([
        { id: 'user-1', email: 'test@example.com', password: 'password123', createdAt: '2026-01-01T00:00:00.000Z' },
      ]),
    );
    localStorage.setItem('matchmaker:v1:session', JSON.stringify({ userId: 'user-1' }));

    render(
      <MemoryRouter initialEntries={['/login']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Найти проект' })).toBeInTheDocument());
  });

  it('shows auth errors from the provider on the login form', async () => {
    localStorage.setItem(
      'matchmaker:v1:users',
      JSON.stringify([
        { id: 'user-1', email: 'test@example.com', password: 'password123', createdAt: '2026-01-01T00:00:00.000Z' },
      ]),
    );

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/login']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/e-?mail/i), 'TEST@example.com');
    await user.type(screen.getByLabelText(/^пароль$/i), 'wrong-password');
    await user.click(screen.getByRole('button', { name: /войти/i }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/Неверный email или пароль/i),
    );
    expect(screen.getByLabelText(/e-?mail/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^пароль$/i)).toHaveAttribute('aria-invalid', 'true');
    expect(document.querySelector('.auth-form__alert')).not.toBeInTheDocument();
  });

  it('shows auth errors from the provider on the register form', async () => {
    localStorage.setItem(
      'matchmaker:v1:users',
      JSON.stringify([
        { id: 'user-1', email: 'test@example.com', password: 'password123', createdAt: '2026-01-01T00:00:00.000Z' },
      ]),
    );

    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/register']}>
        <MockAuthProvider>
          <AppRouter />
        </MockAuthProvider>
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/имя пользователя/i), 'existing-user');
    await user.click(screen.getByRole('radio', { name: /команду или проект/i }));
    await user.type(screen.getByLabelText(/e-?mail/i), ' TEST@example.com ');
    await user.type(screen.getByLabelText(/^пароль$/i), 'password123');
    await user.type(screen.getByLabelText(/подтвердите пароль/i), 'password123');
    await user.click(screen.getByRole('button', { name: /зарегистрироваться/i }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(/Пользователь с таким email уже существует/i),
    );
    expect(screen.getByLabelText(/e-?mail/i)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^пароль$/i)).toHaveAttribute('aria-invalid', 'false');
  });
});

function LocationProbe() {
  const location = useLocation();

  return (
    <output data-testid="current-location">
      {location.pathname}
      {location.search}
      {location.hash}
    </output>
  );
}
