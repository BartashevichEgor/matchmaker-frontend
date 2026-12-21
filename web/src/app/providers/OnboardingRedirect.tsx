import { localizeMessage, tr, useLocale } from '../../shared/i18n/index';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getOnboarding, type Onboarding } from '../../shared/lib/api/onboarding-api';

export function OnboardingRedirect({ children }: { children: ReactNode }) {
  useLocale();
  const location = useLocation();
  const [setup, setSetup] = useState<{ pathname: string; value: Onboarding } | null>(null);
  const [error, setError] = useState<{ pathname: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setSetup(null);
    setError(null);
    getOnboarding(controller.signal).then((value) => setSetup({ pathname: location.pathname, value })).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError({ pathname: location.pathname, message: reason instanceof Error ? reason.message : tr('could_not_check_your_account_setup') });
    });
    return () => controller.abort();
  }, [retry, location.pathname]);

  const currentSetup = setup?.pathname === location.pathname ? setup.value : null;
  const currentError = error?.pathname === location.pathname ? error.message : '';
  if (location.pathname === '/profile/create' || location.pathname === '/projects/create') return <>{children}</>;
  if (!currentSetup && !currentError) return <p role="status">{tr('checking_account_setup')}</p>;
  if (currentError) return <main role="alert"><p>{localizeMessage(currentError)}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>{tr('retry')}</button></main>;
  if (currentSetup?.next_setup === 'profile') return <Navigate to="/profile/create?setup=1" replace />;
  if (currentSetup?.next_setup === 'project') return <Navigate to="/projects/create?setup=1" replace />;
  return <>{children}</>;
}
