// The website's only way to the API (PLAN.md §3). Errors are the app's own ApiError and codes
// (docs/API.md → Error Codes Standard), so screens show the same messages: t(errorMessageKey(e)).
//
// Two rules are built in:
// * On the server (rendering a page) only public GETs, never with anyone's cookie: a rendered
//   page can then never hold one person's data for another, and can be cached.
// * In the browser, signed-in requests carry the session cookie (credentials: 'include', W1.2),
//   and every change carries X-Requested-With, which the API checks against forged requests (W1.3).
import { ApiError, type ApiErrorCode } from '@app/services/api/errors';
import { deviceId } from './deviceId';

export { ApiError, errorMessageKey } from '@app/services/api/errors';

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

const REQUEST_TIMEOUT_MS = 15_000; // as the app (frontend/src/config.ts)
const UPLOAD_TIMEOUT_MS = 60_000;
const DEV_API = 'http://localhost:4000/v1';

const onServer = () => typeof window === 'undefined';

/** The server reaches the API by API_URL (it may be an inside address); the browser by VITE_API_URL. */
export function apiBaseUrl(): string {
  if (onServer()) return process.env.API_URL ?? DEV_API;
  return import.meta.env.VITE_API_URL ?? DEV_API;
}

/** Called when the API rejects the session (401 on a signed-in request): the visitor is signed out. */
let onSignedOut: () => void = () => {};
export const setSignedOutHandler = (handler: () => void) => {
  onSignedOut = handler;
};

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const server = onServer();
  if (server && method !== 'GET') throw new Error(`The server only reads public data: ${method} ${path} belongs in the browser`);

  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (!server) headers['X-Device-Id'] = deviceId();
  if (method !== 'GET') headers['X-Requested-With'] = 'madmoon-web';
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(apiBaseUrl() + path, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      credentials: server ? 'omit' : 'include',
      signal: AbortSignal.timeout(isForm ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError('NETWORK');
  }

  const text = await response.text();
  const data = text ? safeJson(text) : undefined;
  if (!response.ok) {
    // A wrong password is a 401 too, but only a signed-in request ending in 401 means the session ended.
    if (response.status === 401 && !server && !path.startsWith('/auth/')) onSignedOut();
    const error = (data as { error?: { code?: string; message?: string } } | undefined)?.error;
    throw new ApiError((error?.code as ApiErrorCode) ?? codeFor(response.status), error?.message, response.status);
  }
  return data as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function codeFor(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 400 || status === 422) return 'VALIDATION';
  if (status === 429) return 'RATE_LIMITED';
  return 'UNKNOWN';
}

/**
 * Every call names its path as written in docs/API.md, with ${…} for the parts that change:
 * api.get(`/listings/${id}`). contract.test.ts reads these calls and checks each one is documented.
 */
export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
