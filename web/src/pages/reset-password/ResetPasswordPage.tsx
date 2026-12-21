import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';
import { emailSchema, normalizeEmail } from '../../shared/lib/auth/auth-schemas';

export function ResetPasswordPage() {
  useLocale();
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
      setError(tr('enter_the_six_digit_code_from_the_email'));
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError(tr('password_must_be_between_8_and_128_characters'));
      return;
    }
    if (password !== passwordConfirm) {
      setError(tr('passwords_do_not_match'));
      return;
    }
    setIsSubmitting(true);
    try {
      await resetPassword({ email, code, password, passwordConfirm });
      navigate('/login?password-reset=success', { replace: true });
    } catch {
      setError(tr('could_not_reset_the_password_check_the_code_and_try_again'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageLayout>
      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
        <div className="auth-form__header">
          <h1>{tr('new_password')}</h1>
          <p>{tr('enter_the_code_from_your_email_and_set_a_new_password')}</p>
        </div>
        {error ? <p role="alert" className="auth-form__form-error">{localizeMessage(error)}</p> : null}
        <div className="auth-form__field">
          <label htmlFor="reset-email">E-mail</label>
          <input id="reset-email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <div className="auth-form__field">
          <label htmlFor="reset-code">{tr('email_code')}</label>
          <input id="reset-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
        </div>
        <div className="auth-form__field">
          <label htmlFor="reset-password">{tr('new_password')}</label>
          <input id="reset-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} />
        </div>
        <div className="auth-form__field">
          <label htmlFor="reset-password-confirm">{tr('repeat_password')}</label>
          <input id="reset-password-confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={passwordConfirm} onChange={(event) => setPasswordConfirm(event.target.value)} />
        </div>
        <button className="button button-primary auth-form__submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? tr('saving_password') : tr('change_password')}
        </button>
        <p className="auth-form__switch"><Link className="auth-form__switch-link" to="/forgot-password">{tr('request_a_new_code')}</Link></p>
      </form>
    </AuthPageLayout>
  );
}
