import { Navigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { AppLoader } from '../../shared/ui/AppLoader';

export function HomePage() {
  const { user, isInitialized } = useAuth();
  if (!isInitialized) return <AppLoader />;
  return <Navigate to={user ? '/feed' : '/login'} replace />;
}
