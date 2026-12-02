import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AuthError,
  type AuthErrorCode,
  type AuthService,
  type CredentialsInput,
  type RegisterInput,
  type ResetPasswordInput,
  type User,
  type WebSession,
} from '../../shared/lib/auth/auth-types';
import { apiAuthService, AUTH_SESSION_CHANGED_EVENT, AUTH_SESSION_EXPIRED_EVENT } from '../../shared/lib/auth/api-auth-service';

type AuthContextValue = {
  user: User | null;
  isInitialized: boolean;
  authError: string | null;
  authErrorCode: AuthErrorCode | null;
  retrySession: () => Promise<void>;
  login: (input: CredentialsInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  verifyEmail: (email: string, code: string) => Promise<void>;
  verifyEmailLink: (email: string, token: string) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  resetPassword: (input: ResetPasswordInput) => Promise<void>;
  getSessions: () => Promise<WebSession[]>;
  revokeSession: (sessionId: string) => Promise<void>;
  logoutAll: () => Promise<void>;
  logout: () => Promise<void>;
  clearAuthError: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const SAFE_AUTH_ERROR_MESSAGE = 'Не удалось выполнить операцию. Попробуйте ещё раз.';

function getErrorDetails(error: unknown): { code: AuthErrorCode | null; message: string } {
  if (error instanceof AuthError) {
    return { code: error.code, message: error.message };
  }

  if (error instanceof Error) {
    return { code: null, message: SAFE_AUTH_ERROR_MESSAGE };
  }

  return { code: null, message: SAFE_AUTH_ERROR_MESSAGE };
}

export function AuthProvider({
  children,
  authService = apiAuthService,
}: {
  children: ReactNode;
  authService?: AuthService;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authErrorCode, setAuthErrorCode] = useState<AuthErrorCode | null>(null);

  useEffect(() => {
    let active = true;

    const initializeAuth = async () => {
      try {
        const currentUser = await authService.getCurrentUser();

        if (!active) {
          return;
        }

        setUser(currentUser);
        setAuthError(null);
        setAuthErrorCode(null);
      } catch (error) {
        if (!active) {
          return;
        }

        setUser(null);
        const details = getErrorDetails(error);
        setAuthError(details.message);
        setAuthErrorCode(details.code);
      } finally {
        if (active) {
          setIsInitialized(true);
        }
      }
    };

    void initializeAuth();

    return () => {
      active = false;
    };
  }, [authService]);

  useEffect(() => {
    const handleSessionChanged = () => {
      setUser(null);
      setAuthError('Сессия изменилась в другой вкладке. Войдите снова.');
      setAuthErrorCode('session_changed');
    };

    window.addEventListener(AUTH_SESSION_CHANGED_EVENT, handleSessionChanged);
    return () => window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, handleSessionChanged);
  }, []);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      setAuthError('Сессия завершилась. Войдите снова.');
      setAuthErrorCode('session_expired');
    };
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, []);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      isInitialized,
      authError,
      authErrorCode,
      retrySession: async () => {
        setIsInitialized(false);
        setAuthError(null);
        setAuthErrorCode(null);
        try {
          setUser(await authService.getCurrentUser());
        } catch (error) {
          setUser(null);
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
        } finally {
          setIsInitialized(true);
        }
      },
      clearAuthError: () => {
        setAuthError(null);
        setAuthErrorCode(null);
      },
      login: async (input: CredentialsInput) => {
        setAuthError(null);
        setAuthErrorCode(null);

        try {
          const nextUser = await authService.login(input);
          setUser(nextUser);
          return nextUser;
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      register: async (input: RegisterInput) => {
        setAuthError(null);
        setAuthErrorCode(null);

        try {
          const nextUser = await authService.register(input);
          // The production API returns an intentionally empty id until e-mail
          // verification is complete. The mock used by component tests returns
          // a local session and keeps the original test flow intact.
          if (nextUser.id) setUser(nextUser);
          return nextUser;
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      verifyEmail: async (email: string, code: string) => {
        setAuthError(null);
        setAuthErrorCode(null);
        try {
          await authService.verifyEmail(email, code);
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      verifyEmailLink: async (email: string, token: string) => {
        setAuthError(null);
        setAuthErrorCode(null);
        try {
          await authService.verifyEmailLink(email, token);
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      resendVerification: async (email: string) => {
        setAuthError(null);
        setAuthErrorCode(null);
        try {
          await authService.resendVerification(email);
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      requestPasswordReset: async (email: string) => {
        setAuthError(null);
        setAuthErrorCode(null);
        try {
          await authService.requestPasswordReset(email);
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      resetPassword: async (input: ResetPasswordInput) => {
        setAuthError(null);
        setAuthErrorCode(null);
        try {
          await authService.resetPassword(input);
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      getSessions: () => authService.getSessions(),
      revokeSession: async (sessionId: string) => {
        try {
          await authService.revokeSession(sessionId);
          setUser(await authService.getCurrentUser());
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      logoutAll: async () => {
        try {
          await authService.logoutAll();
          setUser(null);
          setAuthError(null);
          setAuthErrorCode(null);
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
      logout: async () => {
        setAuthError(null);
        setAuthErrorCode(null);

        try {
          await authService.logout();
          setUser(null);
        } catch (error) {
          const details = getErrorDetails(error);
          setAuthError(details.message);
          setAuthErrorCode(details.code);
          throw error;
        }
      },
    }),
    [authError, authErrorCode, authService, isInitialized, user],
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}
