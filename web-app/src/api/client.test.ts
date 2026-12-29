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

describe('api.upload (a photo, a picture, with its progress)', () => {
  /** A stand-in XMLHttpRequest: records what is sent, and the test answers it. */
  class FakeXhr {
    static last: FakeXhr;
    method = '';
    url = '';
    withCredentials = false;
    timeout = 0;
    headers: Record<string, string> = {};
    body: unknown;
    status = 0;
    responseText = '';
    aborted = false;
    upload: { onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
    onload?: () => void;
    onerror?: () => void;
    ontimeout?: () => void;
    onabort?: () => void;
    constructor() {
      FakeXhr.last = this;
    }
    open(method: string, url: string) {
      this.method = method;
      this.url = url;
    }
    setRequestHeader(name: string, value: string) {
      this.headers[name] = value;
    }
    send(body: unknown) {
      this.body = body;
    }
    abort() {
      this.aborted = true;
      this.onabort?.();
    }
    answer(status: number, body?: unknown) {
      this.status = status;
      this.responseText = body === undefined ? '' : JSON.stringify(body);
      this.onload?.();
    }
  }

  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('window', {});
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
  });

  it('sends the form as other changes are sent, reports progress, and gives the answer', async () => {
    const form = new FormData();
    const progress: number[] = [];
    const done = api.upload<{ url: string }>('/uploads/listing-photo', form, sent => progress.push(sent));
    const xhr = FakeXhr.last;
    expect(xhr.method).toBe('POST');
    expect(xhr.url).toBe('http://localhost:4000/v1/uploads/listing-photo');
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.headers['X-Requested-With']).toBe('madmoon-web');
    expect(xhr.headers['X-Device-Id']).toMatch(/^[0-9a-f]{32}$/);
    expect(xhr.headers['Content-Type']).toBeUndefined();
    expect(xhr.body).toBe(form);
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 });
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 50, total: 0 });
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 100, total: 100 });
    xhr.answer(201, { url: 'http://cdn/p.jpg' });
    await expect(done).resolves.toEqual({ url: 'http://cdn/p.jpg' });
    expect(progress).toEqual([0.25, 1]);
  });

  it('signs out on a 401', async () => {
    const signedOut = vi.fn();
    setSignedOutHandler(signedOut);
    const done = api.upload('/me/avatar', new FormData());
    FakeXhr.last.answer(401, { error: { code: 'UNAUTHORIZED', message: 'Session ended' } });
    await expect(done).rejects.toMatchObject({ code: 'UNAUTHORIZED', status: 401 });
    expect(signedOut).toHaveBeenCalledOnce();
  });

  it('fails with the API’s code, or the status’s when it names none, as other calls do', async () => {
    const codeOf = async (status: number, body?: unknown) => {
      const done = api.upload('/uploads/listing-photo', new FormData());
      FakeXhr.last.answer(status, body);
      return ((await done.catch((e: unknown) => e)) as ApiError).code;
    };
    expect(await codeOf(400, { error: { code: 'INVALID_FILE', message: 'Not a photo' } })).toBe('INVALID_FILE');
    expect(await Promise.all([403, 404, 400, 413, 422, 429, 500].map(status => codeOf(status)))).toEqual([
      'FORBIDDEN',
      'NOT_FOUND',
      'VALIDATION',
      'VALIDATION',
      'VALIDATION',
      'RATE_LIMITED',
      'UNKNOWN',
    ]);
  });

  it('says NETWORK when it can’t be sent, and stops when asked', async () => {
    const failed = api.upload('/uploads/listing-photo', new FormData());
    FakeXhr.last.onerror?.();
    await expect(failed).rejects.toMatchObject({ code: 'NETWORK' });

    const stop = new AbortController();
    const stopped = api.upload('/uploads/listing-photo', new FormData(), undefined, stop.signal);
    stop.abort();
    await expect(stopped).rejects.toMatchObject({ code: 'NETWORK', message: 'aborted' });
    expect(FakeXhr.last.aborted).toBe(true);
  });

  it('is for the browser only', async () => {
    vi.stubGlobal('window', undefined);
    await expect(api.upload('/me/avatar', new FormData())).rejects.toThrow(/belongs in the browser/);
  });
});
