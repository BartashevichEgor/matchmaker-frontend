import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { AppLoader } from '../../shared/ui/AppLoader';

type ProtectedRouteProps = {
  children: ReactNode;
};

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  useLocale();
  const { user, isInitialized, authError, authErrorCode, retrySession } = useAuth();
  const location = useLocation();

  if (!isInitialized) {
    return <AppLoader />;
  }

  if (!user) {
    if (authError && authErrorCode !== 'session_expired' && authErrorCode !== 'session_changed') {
      return (
        <main className="auth-form" role="alert">
          <p>{localizeMessage(authError)}</p>
          <button className="button button-primary" type="button" onClick={() => void retrySession()}>
            {tr('retry_session_check')}
          </button>
        </main>
      );
    }

    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: {
            pathname: location.pathname,
            search: location.search,
            hash: location.hash,
          },
        }}
      />
    );
  }

  return <>{children}</>;
}
