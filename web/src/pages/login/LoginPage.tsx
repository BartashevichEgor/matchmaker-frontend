import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthForm } from '../../features/auth/ui/AuthForm';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';

export function LoginPage() {
  const { user, isInitialized, authError, authErrorCode, clearAuthError, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  if (isInitialized && user) {
    return <Navigate to="/feed" replace />;
  }

  const handleSubmit = async (input: { email: string; password: string }) => {
    await login(input);
    navigate('/feed', { replace: true });
  };

  return (
    <AuthPageLayout>
      {searchParams.get('password-reset') === 'success' ? <p className="auth-form__notice" role="status">Пароль изменён. Войдите с новым паролем.</p> : null}
      <AuthForm
        mode="login"
        title="Вход"
        description="Авторизуйтесь, чтобы получить доступ к защищённым разделам."
        submitLabel="Войти"
        onSubmit={handleSubmit}
        externalError={authError}
        externalErrorCode={authErrorCode}
        onClearExternalError={clearAuthError}
      />
    </AuthPageLayout>
  );
}
