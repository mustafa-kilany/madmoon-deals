// A public page's status code follows the API's answer: 404 for a missing listing, 503 ("can't reach
// the server") when the API is down or failing, and any other error left for the error page.
import { isRouteErrorResponse } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from './client';
import { loadPublic } from './loadPublic';

async function statusOf(error: unknown): Promise<number | 'not a page status'> {
  try {
    await loadPublic(() => Promise.reject(error));
  } catch (thrown) {
    const response = thrown as { data?: unknown; init?: { status?: number } };
    // React Router's data() is a DataWithResponseInit; isRouteErrorResponse is for what reaches the page.
    if (response?.init?.status) return response.init.status;
    if (isRouteErrorResponse(thrown)) return thrown.status;
    return 'not a page status';
  }
  throw new Error('loadPublic should have thrown');
}

describe('loadPublic', () => {
  it('passes the data through', async () => {
    await expect(loadPublic(async () => ({ ok: 1 }))).resolves.toEqual({ ok: 1 });
  });

  it('turns a missing thing into a 404 page', async () => {
    expect(await statusOf(new ApiError('NOT_FOUND', 'gone', 404))).toBe(404);
  });

  it.each([
    ['no answer at all', new ApiError('NETWORK')],
    ['a crash in the API', new ApiError('UNKNOWN', 'boom', 500)],
    ['a proxy with the API down', new ApiError('UNKNOWN', 'bad gateway', 502)],
    ['too many requests', new ApiError('RATE_LIMITED', 'slow down', 429)],
  ])('turns %s into the 503 "can’t reach the server" page', async (_, error) => {
    expect(await statusOf(error)).toBe(503);
  });

  it('leaves anything else to the error page', async () => {
    expect(await statusOf(new ApiError('VALIDATION', 'bad', 422))).toBe('not a page status');
    expect(await statusOf(new TypeError('bug'))).toBe('not a page status');
  });
});
