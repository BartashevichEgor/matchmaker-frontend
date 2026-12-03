import { apiAuthFetch, apiAuthRequest } from './auth/api-auth-service';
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

function toApiClientError(error: unknown): ApiClientError {
  if (error instanceof AuthError && error.code === 'invalid_credentials') return new ApiClientError(401, 'Сессия завершилась. Войдите снова.');
  if (error instanceof AuthError && error.status) return new ApiClientError(error.status, error.message, error.retryAfterSeconds);
  if (error instanceof ApiTransportError) return new ApiClientError(0, error.message);
  if (error instanceof TypeError) return new ApiClientError(0, 'Не удалось подключиться к серверу.');
  if (error instanceof ApiClientError) return error;
  if (error instanceof AuthError) return new ApiClientError(0, error.message);
  return new ApiClientError(0, 'Не удалось подключиться к серверу.');
}

/** Minimal authenticated client shared by feature-level API modules. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await apiAuthRequest<T>(path, init);
  } catch (error) {
    throw toApiClientError(error);
  }
}

/** Authenticated binary response for profile media; errors keep the same API mapping. */
export async function apiBlobRequest(path: string, init: RequestInit = {}): Promise<Blob> {
  try {
    return await (await apiAuthFetch(path, { ...init, headers: { Accept: 'image/jpeg', ...init.headers } })).blob();
  } catch (error) {
    throw toApiClientError(error);
  }
}
