import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthForm } from '../../features/auth/ui/AuthForm';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';

export function LoginPage() {
  useLocale();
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
      {searchParams.get('password-reset') === 'success' ? <p className="auth-form__notice" role="status">{tr('password_changed_log_in_with_your_new_password')}</p> : null}
      <AuthForm
        mode="login"
        title={tr('login_title')}
        description={tr('log_in_to_access_protected_sections')}
        submitLabel={tr('log_in')}
        onSubmit={handleSubmit}
        externalError={localizeMessage(authError)}
        externalErrorCode={authErrorCode}
        onClearExternalError={clearAuthError}
      />
    </AuthPageLayout>
  );
}
