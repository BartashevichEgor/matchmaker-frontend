import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AuthForm } from '../../features/auth/ui/AuthForm';
import { AuthPageLayout } from '../../layouts/AuthPageLayout/AuthPageLayout';
import type { RegisterInput } from '../../shared/lib/auth/auth-types';

export function RegisterPage() {
  useLocale();
  const { user, isInitialized, authError, authErrorCode, clearAuthError, register } = useAuth();
  const navigate = useNavigate();

  if (isInitialized && user) {
    return <Navigate to="/feed" replace />;
  }

  const handleSubmit = async (input: RegisterInput) => {
    const createdUser = await register(input);
    navigate(createdUser.id ? '/feed' : '/verify-email', {
      replace: true,
      state: { email: input.email.trim().toLowerCase(), mode: input.mode },
    });
  };

  return (
    <AuthPageLayout>
      <AuthForm
        mode="register"
        title={tr('registration')}
        description={tr('after_registering_confirm_your_email_with_the_code_in_the_message')}
        submitLabel={tr('sign_up')}
        onSubmit={handleSubmit}
        externalError={localizeMessage(authError)}
        externalErrorCode={authErrorCode}
        onClearExternalError={clearAuthError}
      />
    </AuthPageLayout>
  );
}
