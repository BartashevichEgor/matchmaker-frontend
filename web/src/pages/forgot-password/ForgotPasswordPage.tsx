import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';
import { emailSchema, normalizeEmail } from '../../shared/lib/auth/auth-schemas';

export function ForgotPasswordPage() {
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
      setError(validatedEmail.error.issues[0]?.message ?? 'Введите корректный email.');
      return;
    }
    setIsSubmitting(true);
    try {
      await requestPasswordReset(normalizeEmail(validatedEmail.data));
      setNotice(true);
    } catch {
      setError('Не удалось отправить запрос. Проверьте соединение и попробуйте ещё раз.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageLayout>
      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="auth-form__header">
          <h1>Сброс пароля</h1>
          <p>Укажите e-mail, связанный с аккаунтом.</p>
        </div>
        {notice ? (
          <div role="status" className="auth-form__notice">
            <p>Если для этого адреса требуется сброс пароля, мы отправили письмо с кодом.</p>
            <Link className="button button-primary" to="/reset-password" state={{ email: normalizeEmail(email) }}>Ввести код</Link>
          </div>
        ) : null}
        {error ? <p role="alert" className="auth-form__form-error">{error}</p> : null}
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
          {isSubmitting ? 'Отправка...' : 'Отправить инструкции'}
        </button>
        <p className="auth-form__switch"><Link className="auth-form__switch-link" to="/login">Вернуться ко входу</Link></p>
      </form>
    </AuthPageLayout>
  );
}
