import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { type FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';
import { emailSchema, normalizeEmail } from '../../shared/lib/auth/auth-schemas';

type VerificationState = { email?: unknown; mode?: unknown };

export function VerifyEmailPage() {
  useLocale();
  const { user, isInitialized, authError, clearAuthError, verifyEmail, resendVerification } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = location.state as VerificationState | null;
  const stateEmail = typeof routeState?.email === 'string' ? emailSchema.safeParse(routeState.email) : null;
  const [email, setEmail] = useState(() => stateEmail?.success ? normalizeEmail(stateEmail.data) : '');
  const mode = routeState?.mode === 'project' ? 'project' : 'developer';
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    // Older email templates may still link with query/hash values. Strip them without
    // reading or submitting any email or token from the URL.
    if (location.search || location.hash) {
      navigate(location.pathname, { replace: true, state: location.state });
    }
  }, [location.hash, location.pathname, location.search, location.state, navigate]);

  if (isInitialized && user) return <Navigate to="/feed" replace />;

  const getValidatedEmail = () => {
    const result = emailSchema.safeParse(email);
    if (!result.success) {
      setLocalError(result.error.issues[0]?.message ?? tr('enter_a_valid_email_address'));
      return null;
    }
    return normalizeEmail(result.data);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearAuthError();
    const validatedEmail = getValidatedEmail();
    if (!validatedEmail) return;
    if (!/^\d{6}$/.test(code)) {
      setLocalError(tr('enter_the_six_digit_code_from_the_email'));
      return;
    }
    setLocalError(null);
    setIsSubmitting(true);
    try {
      await verifyEmail(validatedEmail, code);
      navigate('/login', { replace: true, state: { mode } });
    } catch {
      // AuthProvider exposes the safe API error below.
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    clearAuthError();
    setLocalError(null);
    setNotice(null);
    const validatedEmail = getValidatedEmail();
    if (!validatedEmail) return;
    setIsSubmitting(true);
    try {
      await resendVerification(validatedEmail);
      setNotice(tr('if_this_address_needs_verification_a_new_email_has_been_sent'));
    } catch {
      // AuthProvider maps service errors to a safe message.
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageLayout>
      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="auth-form__header">
          <h1>{tr('verify_your_email')}</h1>
          <p>{email ? tr('enter_the_code_from_the_email_sent_to', { v0: email }) : tr('enter_your_email_and_the_code_from_the_message')}</p>
        </div>
        {localError || authError ? <p role="alert" className="auth-form__form-error">{localError ?? authError}</p> : null}
        {notice ? <p role="status" className="auth-form__notice">{localizeMessage(notice)}</p> : null}
        {!email ? (
          <div className="auth-form__field">
            <label htmlFor="verification-email">E-mail</label>
            <input id="verification-email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
        ) : null}
        <div className="auth-form__field">
          <label htmlFor="verification-code">{tr('verification_code')}</label>
          <input id="verification-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="123456" />
        </div>
        <button className="button button-primary auth-form__submit" type="submit" disabled={isSubmitting || !email.trim()}>
          {isSubmitting ? tr('checking') : tr('verify_email')}
        </button>
        <button className="auth-form__resend" type="button" onClick={() => void handleResend()} disabled={isSubmitting}>
          {tr('resend_email')}
        </button>
        <p className="auth-form__switch">{tr('already_verified_your_email')} <Link className="auth-form__switch-link" to="/login">{tr('log_in')}</Link></p>
      </form>
    </AuthPageLayout>
  );
}
