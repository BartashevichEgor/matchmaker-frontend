import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';

export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await requestPasswordReset(email);
      setNotice(true);
    } catch {
      setError('Не удалось отправить запрос. Проверьте соединение и попробуйте ещё раз.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageLayout>
      <form className="auth-form" onSubmit={(event) => void handleSubmit(event)}>
        <div className="auth-form__header">
          <h1>Сброс пароля</h1>
          <p>Укажите e-mail, связанный с аккаунтом.</p>
        </div>
        {notice ? <p role="status" className="auth-form__notice">Если аккаунт существует, мы отправили инструкции по сбросу пароля.</p> : null}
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
