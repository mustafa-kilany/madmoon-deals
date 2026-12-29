// What a public page's loader wraps its API reads in (PATTERNS.md §3, §10): the API's answer becomes
// a real status code for the page. Not found → 404; the API down, overloaded or failing → 503, the
// "can't reach the server" page (root.tsx's ErrorBoundary). Anything else is a bug: the error page.
import { data } from 'react-router';
import { ApiError } from './client';

export async function loadPublic<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.code === 'NOT_FOUND') throw data(null, { status: 404 });
      if (e.code === 'NETWORK' || e.code === 'RATE_LIMITED' || (e.status ?? 0) >= 500) {
        throw data(null, { status: 503 });
      }
    }
    throw e;
  }
}
