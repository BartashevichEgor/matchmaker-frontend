export type User = {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  onboardingMode?: 'developer' | 'project';
};

export type CredentialsInput = {
  email: string;
  password: string;
};

export type RegisterInput = CredentialsInput & {
  username: string;
  mode: 'developer' | 'project';
};

export type RegisterFormInput = RegisterInput & {
  confirmPassword: string;
};

export type ResetPasswordInput = {
  email: string;
  code: string;
  password: string;
  passwordConfirm: string;
};

export type WebSession = {
  id: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: number;
  revokedAt: string | null;
  revocationReason: string | null;
  userAgent: string | null;
};

export type AuthService = {
  register(input: RegisterInput): Promise<User>;
  login(input: CredentialsInput): Promise<User>;
  verifyEmail(email: string, code: string): Promise<void>;
  verifyEmailLink(email: string, token: string): Promise<void>;
  resendVerification(email: string): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  resetPassword(input: ResetPasswordInput): Promise<void>;
  getSessions(): Promise<WebSession[]>;
  revokeSession(sessionId: string): Promise<void>;
  logoutAll(): Promise<void>;
  logout(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
};

export type AuthErrorCode =
  | 'duplicate_email'
  | 'duplicate_username'
  | 'invalid_credentials'
  | 'email_unverified'
  | 'verification_code_invalid'
  | 'verification_link_invalid'
  | 'session_expired'
  | 'session_changed'
  | 'forbidden'
  | 'network_error'
  | 'storage_unavailable'
  | 'validation_error'
  | 'conflict'
  | 'not_found'
  | 'rate_limited';

export class AuthError extends Error {
  code: AuthErrorCode;
  cause?: unknown;
  status?: number;
  retryAfterSeconds?: number;

  constructor(code: AuthErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.cause = cause;
  }
}
