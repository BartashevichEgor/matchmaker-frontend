import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';
import { emailSchema, normalizeEmail } from '../../shared/lib/auth/auth-schemas';

export function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const stateEmail = (location.state as { email?: unknown } | null)?.email;
  const parsedStateEmail = typeof stateEmail === 'string' ? emailSchema.safeParse(stateEmail) : null;
  const [email, setEmail] = useState(parsedStateEmail?.success ? normalizeEmail(parsedStateEmail.data) : '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code)) {
      setError('Введите шестизначный код из письма.');
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError('Пароль должен содержать от 8 до 128 символов.');
      return;
    }
    if (password !== passwordConfirm) {
      setError('Пароли не совпадают.');
      return;
    }
    setIsSubmitting(true);
    try {
      await resetPassword({ email, code, password, passwordConfirm });
      navigate('/login?password-reset=success', { replace: true });
    } catch {
      setError('Не удалось сбросить пароль. Проверьте код и попробуйте ещё раз.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageLayout>
      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
        <div className="auth-form__header">
          <h1>Новый пароль</h1>
          <p>Введите код из письма и задайте новый пароль.</p>
        </div>
        {error ? <p role="alert" className="auth-form__form-error">{error}</p> : null}
        <div className="auth-form__field">
          <label htmlFor="reset-email">E-mail</label>
          <input id="reset-email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <div className="auth-form__field">
          <label htmlFor="reset-code">Код из письма</label>
          <input id="reset-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
        </div>
        <div className="auth-form__field">
          <label htmlFor="reset-password">Новый пароль</label>
          <input id="reset-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
        </div>
        <div className="auth-form__field">
          <label htmlFor="reset-password-confirm">Повторите пароль</label>
          <input id="reset-password-confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={passwordConfirm} onChange={(event) => setPasswordConfirm(event.target.value)} />
        </div>
        <button className="button button-primary auth-form__submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Сохранение...' : 'Изменить пароль'}
        </button>
        <p className="auth-form__switch"><Link className="auth-form__switch-link" to="/forgot-password">Запросить новый код</Link></p>
      </form>
    </AuthPageLayout>
  );
}
