import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthError } from '../../shared/lib/auth/auth-types';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';

export function VerifyEmailPage() {
  const { user, isInitialized, authError, clearAuthError, verifyEmail, verifyEmailLink, resendVerification } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const linkParams = new URLSearchParams(location.hash.slice(1));
  const [email] = useState(() => searchParams.get('email') ?? linkParams.get('email') ?? '');
  const mode = searchParams.get('mode') === 'project' ? 'project' : 'developer';
  const linkToken = linkParams.get('token');
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const linkStarted = useRef(false);

  useEffect(() => {
    if (!searchParams.has('token')) return;
    const cleanedSearch = new URLSearchParams(location.search);
    cleanedSearch.delete('token');
    const query = cleanedSearch.toString();
    navigate(`${location.pathname}${query ? `?${query}` : ''}`, { replace: true });
  }, [location.pathname, location.search, navigate, searchParams]);

  useEffect(() => {
    if (!email || !linkToken || linkStarted.current) return;
    linkStarted.current = true;
    const cleanedSearch = new URLSearchParams(location.search);
    cleanedSearch.delete('token');
    cleanedSearch.delete('email');
    const query = cleanedSearch.toString();
    navigate(`${location.pathname}${query ? `?${query}` : ''}`, { replace: true });
    void verifyEmailLink(email, linkToken)
      .then(() => navigate('/login', { replace: true }))
      .catch((error: unknown) => {
        if (error instanceof AuthError && error.code === 'verification_link_invalid') {
          setLocalError(error.message);
          return;
        }
        setLocalError('Не удалось проверить ссылку. Проверьте соединение или запросите новое письмо.');
      });
  }, [email, linkToken, location.hash, location.pathname, location.search, mode, navigate, verifyEmailLink]);

  if (isInitialized && user) return <Navigate to="/feed" replace />;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearAuthError();
    if (!email) {
      setLocalError('Не указан e-mail. Зарегистрируйтесь ещё раз.');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setLocalError('Введите шестизначный код из письма.');
      return;
    }
    setLocalError(null);
    setIsSubmitting(true);
    try {
      await verifyEmail(email, code);
      navigate(`/login?mode=${mode}`, { replace: true });
    } catch {
      // AuthProvider exposes the safe API error below.
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      setLocalError('Не указан e-mail. Зарегистрируйтесь ещё раз.');
      return;
    }
    clearAuthError();
    setLocalError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      await resendVerification(email);
      setNotice('Если для этого адреса требуется подтверждение, новое письмо уже отправлено.');
    } catch {
      // AuthProvider maps service errors to a safe message.
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageLayout>
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-form__header">
          <h1>Подтвердите e-mail</h1>
          <p>Введите код из письма, отправленного на {email || 'ваш e-mail'}.</p>
        </div>
        {localError || authError ? <p role="alert" className="auth-form__form-error">{localError ?? authError}</p> : null}
        {notice ? <p role="status" className="auth-form__notice">{notice}</p> : null}
        {linkToken ? <p role="status">Проверяем ссылку из письма…</p> : null}
        <div className="auth-form__field">
          <label htmlFor="verification-code">Код подтверждения</label>
          <input id="verification-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} placeholder="123456" />
        </div>
        <button className="button button-primary auth-form__submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Проверка...' : 'Подтвердить e-mail'}
        </button>
        <button className="auth-form__resend" type="button" onClick={() => void handleResend()} disabled={isSubmitting}>
          Отправить письмо ещё раз
        </button>
        <p className="auth-form__switch">Уже подтвердили e-mail? <Link className="auth-form__switch-link" to="/login">Войти</Link></p>
      </form>
    </AuthPageLayout>
  );
}
