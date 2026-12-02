import { apiAuthRequest } from './auth/api-auth-service';
import { AuthError } from './auth/auth-types';
import { ApiTransportError } from './api/http-client';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

/** Minimal authenticated client shared by feature-level API modules. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await apiAuthRequest<T>(path, init);
  } catch (error) {
    if (error instanceof AuthError && error.code === 'invalid_credentials') {
      throw new ApiClientError(401, 'Сессия завершилась. Войдите снова.');
    }
    if (error instanceof AuthError && error.status) {
      throw new ApiClientError(error.status, error.message, error.retryAfterSeconds);
    }
    if (error instanceof ApiTransportError) throw new ApiClientError(0, error.message);
    if (error instanceof TypeError) {
      throw new ApiClientError(0, 'Не удалось подключиться к серверу.');
    }
    if (error instanceof ApiClientError) {
      throw error;
    }
    if (error instanceof AuthError) throw new ApiClientError(0, error.message);
    throw new ApiClientError(0, 'Не удалось подключиться к серверу.');
  }
}
