const REQUEST_TIMEOUT_MS = 15_000;
let fallbackRequestId = 0;

export class ApiTransportError extends Error {
  constructor(public readonly reason: 'offline' | 'timeout') {
    super(reason === 'timeout' ? 'Request timed out.' : 'Could not reach the API.');
    this.name = 'ApiTransportError';
  }
}

function requestId() {
  return globalThis.crypto?.randomUUID?.() ?? `web-${Date.now()}-${++fallbackRequestId}`;
}

export async function httpRequest(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const onAbort = () => controller.abort(init.signal?.reason);
  if (init.signal?.aborted) onAbort();
  else init.signal?.addEventListener('abort', onAbort, { once: true });

  const headers = new Headers(init.headers);
  const id = requestId();
  if (new URL(url, window.location.href).origin === window.location.origin) headers.set('X-Request-ID', id);
  const timeout = setTimeout(() => controller.abort(new DOMException('Request timed out.', 'TimeoutError')), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...init,
      headers,
      signal: controller.signal,
      credentials: init.credentials ?? 'omit',
      redirect: 'error',
    });
    if (response.status === 429 || response.status >= 500) {
      console.warn('API request failed', { requestId: id, status: response.status });
    }
    return response;
  } catch (error) {
    if (init.signal?.aborted) throw error;
    const reason = controller.signal.aborted ? 'timeout' : 'offline';
    console.warn('API request failed', { requestId: id, reason });
    throw new ApiTransportError(reason);
  } finally {
    clearTimeout(timeout);
    init.signal?.removeEventListener('abort', onAbort);
  }
}
