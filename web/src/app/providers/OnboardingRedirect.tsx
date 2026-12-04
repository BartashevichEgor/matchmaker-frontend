import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getOnboarding, type Onboarding } from '../../shared/lib/api/onboarding-api';

export function OnboardingRedirect({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [setup, setSetup] = useState<{ pathname: string; value: Onboarding } | null>(null);
  const [error, setError] = useState<{ pathname: string; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setSetup(null);
    setError(null);
    getOnboarding(controller.signal).then((value) => setSetup({ pathname: location.pathname, value })).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError({ pathname: location.pathname, message: reason instanceof Error ? reason.message : 'Не удалось проверить настройку аккаунта.' });
    });
    return () => controller.abort();
  }, [retry, location.pathname]);

  const currentSetup = setup?.pathname === location.pathname ? setup.value : null;
  const currentError = error?.pathname === location.pathname ? error.message : '';
  if (location.pathname === '/profile/create' || location.pathname === '/projects/create') return <>{children}</>;
  if (!currentSetup && !currentError) return <p role="status">Проверяем настройки аккаунта…</p>;
  if (currentError) return <main role="alert"><p>{currentError}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button></main>;
  if (currentSetup?.next_setup === 'profile') return <Navigate to="/profile/create?setup=1" replace />;
  if (currentSetup?.next_setup === 'project') return <Navigate to="/projects/create?setup=1" replace />;
  return <>{children}</>;
}
