import type { ReactNode } from 'react';
import { AuthProvider } from '../app/providers/AuthProvider';
import { mockAuthService } from '../shared/lib/auth/mock-auth-service';

export function MockAuthProvider({ children }: { children: ReactNode }) {
  return <AuthProvider authService={mockAuthService}>{children}</AuthProvider>;
}
