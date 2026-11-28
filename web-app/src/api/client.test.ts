import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, errorMessageKey, setSignedOutHandler } from './client';

const fetchMock = vi.fn();

function reply(status: number, body?: unknown) {
  fetchMock.mockResolvedValueOnce(new Response(body === undefined ? null : JSON.stringify(body), { status }));
}

const sent = () => {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return { url, init, headers: init.headers as Record<string, string> };
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('on the server (rendering a page)', () => {
  it('reads public data without anyone’s cookie or device id', async () => {
    vi.stubEnv('API_URL', 'http://api.inside/v1');
    reply(200, { items: [] });
    await expect(api.get('/listings')).resolves.toEqual({ items: [] });
    const { url, init, headers } = sent();
    expect(url).toBe('http://api.inside/v1/listings');
    expect(init.credentials).toBe('omit');
    expect(headers['X-Device-Id']).toBeUndefined();
  });

  it('refuses to change anything', async () => {
    await expect(api.post('/offers', {})).rejects.toThrow(/belongs in the browser/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('in the browser', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
  });

  it('sends the session cookie and the same device id every time', async () => {
    reply(200, {});
    reply(200, {});
    await api.get('/me');
    await api.get('/me');
    const [first, second] = fetchMock.mock.calls.map(c => (c[1] as RequestInit).headers as Record<string, string>);
    expect((fetchMock.mock.calls[0]![1] as RequestInit).credentials).toBe('include');
    expect(first!['X-Device-Id']).toMatch(/^[0-9a-f]{32}$/);
    expect(second!['X-Device-Id']).toBe(first!['X-Device-Id']);
    expect(first!['X-Requested-With']).toBeUndefined();
  });

  it('marks every change as coming from the website, with a JSON body', async () => {
    reply(201, { id: 'o1' });
    await api.post('/offers', { listingId: 'x', amountFils: 5000 });
    const { init, headers } = sent();
    expect(init.method).toBe('POST');
    expect(headers['X-Requested-With']).toBe('madmoon-web');
    expect(headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe('{"listingId":"x","amountFils":5000}');
  });

  it('lets the browser set the form boundary for uploads', async () => {
    reply(201, {});
    await api.post('/uploads/listing-photo', new FormData());
    expect(sent().headers['Content-Type']).toBeUndefined();
    expect(sent().headers['X-Requested-With']).toBe('madmoon-web');
  });

  it('signs out when the session is rejected, but not on a wrong password', async () => {
    const signedOut = vi.fn();
    setSignedOutHandler(signedOut);
    reply(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Wrong email or password' } });
    await expect(api.post('/auth/login', {})).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
    expect(signedOut).not.toHaveBeenCalled();
    reply(401, { error: { code: 'UNAUTHORIZED', message: 'Session ended' } });
    await expect(api.get('/me')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(signedOut).toHaveBeenCalledOnce();
  });
});

describe('errors', () => {
  it('uses the code the API sends', async () => {
    reply(409, { error: { code: 'ITEM_UNAVAILABLE', message: 'Sold' } });
    const error = await api.get('/listings/x').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'ITEM_UNAVAILABLE', status: 409, message: 'Sold' });
    expect(errorMessageKey(error)).toBe('errors.ITEM_UNAVAILABLE');
  });

  it('falls back on the status when the body says nothing', async () => {
    reply(404);
    await expect(api.get('/listings/x')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    reply(502);
    const error = await api.get('/listings').catch((e: unknown) => e);
    expect(errorMessageKey(error)).toBe('errors.UNKNOWN');
  });

  it('says NETWORK when the API can’t be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    await expect(api.get('/categories')).rejects.toMatchObject({ code: 'NETWORK' });
  });
});
