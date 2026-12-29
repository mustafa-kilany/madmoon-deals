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

/**
 * `keepalive`: the browser finishes the request even if the tab closes (log-out). `timeoutMs`: a shorter wait.
 */
export type RequestOptions = { keepalive?: boolean; timeoutMs?: number };

async function request<T>(method: Method, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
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
      keepalive: options.keepalive,
      signal: AbortSignal.timeout(options.timeoutMs ?? (isForm ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS)),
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
  if (status === 400 || status === 413 || status === 422) return 'VALIDATION';
  if (status === 429) return 'RATE_LIMITED';
  return 'UNKNOWN';
}

/**
 * An upload in the browser (a photo, a picture), with how much has been sent: fetch can't tell, so this
 * goes through XMLHttpRequest. It sends what request() sends (the cookie, X-Device-Id, X-Requested-With,
 * no Content-Type so the browser sets the form's boundary), and fails the same way: the same ApiError
 * codes, and a 401 signs the visitor out. `signal` stops it (ApiError NETWORK, 'aborted').
 */
function upload<T>(path: string, form: FormData, onProgress?: (sent: number) => void, signal?: AbortSignal): Promise<T> {
  if (onServer()) return Promise.reject(new Error(`The server only reads public data: POST ${path} belongs in the browser`));
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', apiBaseUrl() + path);
    xhr.withCredentials = true;
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('X-Device-Id', deviceId());
    xhr.setRequestHeader('X-Requested-With', 'madmoon-web');
    if (onProgress) {
      xhr.upload.onprogress = event => {
        if (event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
      };
    }
    xhr.onload = () => {
      const data = xhr.responseText ? safeJson(xhr.responseText) : undefined;
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data as T);
        return;
      }
      if (xhr.status === 401) onSignedOut();
      const error = (data as { error?: { code?: string; message?: string } } | undefined)?.error;
      reject(new ApiError((error?.code as ApiErrorCode) ?? codeFor(xhr.status), error?.message, xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('NETWORK'));
    xhr.ontimeout = () => reject(new ApiError('NETWORK'));
    xhr.onabort = () => reject(new ApiError('NETWORK', 'aborted'));
    if (signal?.aborted) {
      reject(new ApiError('NETWORK', 'aborted'));
      return;
    }
    signal?.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}

/**
 * Every call names its path as written in docs/API.md, with ${…} for the parts that change:
 * api.get(`/listings/${id}`). contract.test.ts reads these calls and checks each one is documented.
 */
export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body, options),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
  /** POST a form (a photo) with its progress, 0…1, as it's sent. */
  upload: <T>(path: string, form: FormData, onProgress?: (sent: number) => void, signal?: AbortSignal) => upload<T>(path, form, onProgress, signal),
};
