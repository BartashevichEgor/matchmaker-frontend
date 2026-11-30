import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getOnboarding, type Onboarding } from '../../shared/lib/api/onboarding-api';

export function OnboardingRedirect({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [setup, setSetup] = useState<Onboarding | null>(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setSetup(null);
    setError('');
    getOnboarding(controller.signal).then(setSetup).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Не удалось проверить настройку аккаунта.');
    });
    return () => controller.abort();
  }, [retry, location.pathname]);

  if (location.pathname === '/profile/create' || location.pathname === '/projects/create') return <>{children}</>;
  if (!setup && !error) return <p role="status">Проверяем настройки аккаунта…</p>;
  if (error) return <main role="alert"><p>{error}</p><button className="button button-primary" type="button" onClick={() => setRetry((value) => value + 1)}>Повторить</button></main>;
  if (setup?.next_setup === 'profile') return <Navigate to="/profile/create?setup=1" replace />;
  if (setup?.next_setup === 'project') return <Navigate to="/projects/create?setup=1" replace />;
  return <>{children}</>;
}
