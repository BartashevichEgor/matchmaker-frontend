import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';
import { emailSchema, normalizeEmail } from '../../shared/lib/auth/auth-schemas';

export function ForgotPasswordPage() {
  useLocale();
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const validatedEmail = emailSchema.safeParse(email);
    if (!validatedEmail.success) {
      setError(validatedEmail.error.issues[0]?.message ?? tr('enter_a_valid_email_address'));
      return;
    }
    setIsSubmitting(true);
    try {
      await requestPasswordReset(normalizeEmail(validatedEmail.data));
      setNotice(true);
    } catch {
      setError(tr('could_not_send_the_request_check_your_connection_and_try_again'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageLayout>
      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="auth-form__header">
          <h1>{tr('reset_password')}</h1>
          <p>{tr('enter_the_email_address_linked_to_your_account')}</p>
        </div>
        {notice ? (
          <div role="status" className="auth-form__notice">
            <p>{tr('if_this_address_requires_a_password_reset_we_sent_an_email_with_a')}</p>
            <Link className="button button-primary" to="/reset-password" state={{ email: normalizeEmail(email) }}>{tr('enter_code')}</Link>
          </div>
        ) : null}
        {error ? <p role="alert" className="auth-form__form-error">{localizeMessage(error)}</p> : null}
        <div className="auth-form__field">
          <label htmlFor="reset-request-email">E-mail</label>
          <input
            id="reset-request-email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => { setEmail(event.target.value); setNotice(false); }}
          />
        </div>
        <button className="button button-primary auth-form__submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? tr('submitting') : tr('send_instructions')}
        </button>
        <p className="auth-form__switch"><Link className="auth-form__switch-link" to="/login">{tr('back_to_login')}</Link></p>
      </form>
    </AuthPageLayout>
  );
}
