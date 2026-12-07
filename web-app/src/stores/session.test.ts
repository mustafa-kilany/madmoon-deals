// Signing out (log-out, or a 401 from the API) takes away everything private, and only that: the
// saved items, the kept hint, and the private queries; public listings stay on the page.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@app/lib/types';

const memory = new Map<string, string>();
const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetModules();
  memory.clear();
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
    key: (index: number) => [...memory.keys()][index] ?? null,
    get length() {
      return memory.size;
    },
  });
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const user = { id: 'u1', name: 'Ahmad', email: 'ahmad@madmoondeals.com', avatarUrl: '', verified: false, cityId: 'amman', method: 'email' } as User;

async function load() {
  const { useSessionStore, startSession } = await import('./session');
  const { useFavoritesStore } = await import('./favorites');
  const { getQueryClient, queryKeys } = await import('~/api/queryClient');
  return { useSessionStore, startSession, useFavoritesStore, client: getQueryClient(), queryKeys };
}

describe('the session', () => {
  it('signs out: saved items, the hint and private data go; public listings stay', async () => {
    const { useSessionStore, useFavoritesStore, client, queryKeys } = await load();
    useSessionStore.getState().signIn(user);
    useFavoritesStore.getState().toggle('mobiles-0');
    client.setQueryData(queryKeys.orders, [{ id: 'SA-1' }]);
    client.setQueryData(queryKeys.chats, []);
    client.setQueryData(['auctions-won'], []);
    client.setQueryData(queryKeys.item('mobiles-0'), { id: 'mobiles-0' });
    client.setQueryData(queryKeys.categories, []);
    expect(JSON.parse(memory.get('session')!).state.hint).toEqual({ id: 'u1', name: 'Ahmad', avatarUrl: '', role: undefined, verified: false });

    useSessionStore.getState().signOut();

    expect(useSessionStore.getState()).toMatchObject({ status: 'guest', user: null, hint: null });
    expect(useFavoritesStore.getState().ids).toEqual([]);
    expect(client.getQueryData(queryKeys.me)).toBeUndefined();
    expect(client.getQueryData(queryKeys.orders)).toBeUndefined();
    expect(client.getQueryData(queryKeys.chats)).toBeUndefined();
    expect(client.getQueryData(['auctions-won'])).toBeUndefined();
    expect(client.getQueryData(queryKeys.item('mobiles-0'))).toEqual({ id: 'mobiles-0' });
    expect(client.getQueryData(queryKeys.categories)).toEqual([]);
  });

  it('keeps no email in this browser', async () => {
    const { useSessionStore } = await load();
    useSessionStore.getState().signIn(user);
    expect(memory.get('session')).not.toContain('@');
  });

  it('starts as "unknown", then /me decides', async () => {
    const { useSessionStore, startSession } = await load();
    expect(useSessionStore.getState().status).toBe('unknown');
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(user), { status: 200 }));
    await startSession();
    expect(useSessionStore.getState()).toMatchObject({ status: 'signedIn', user });
  });

  it('a 401 from /me makes a guest and clears what was saved', async () => {
    const { useSessionStore, useFavoritesStore, startSession } = await load();
    useFavoritesStore.getState().toggle('mobiles-0');
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED' } }), { status: 401 }));
    await startSession();
    expect(useSessionStore.getState().status).toBe('guest');
    expect(useFavoritesStore.getState().ids).toEqual([]);
  });

  it('stays "unknown" when the API can’t be reached', async () => {
    const { useSessionStore, startSession } = await load();
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await startSession();
    expect(useSessionStore.getState().status).toBe('unknown');
  });

  it('a 401 on any signed-in call signs out', async () => {
    const { useSessionStore } = await load();
    const { api } = await import('~/api/client');
    useSessionStore.getState().signIn(user);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED' } }), { status: 401 }));
    await expect(api.get('/me/orders')).rejects.toThrow();
    expect(useSessionStore.getState().status).toBe('guest');
  });

  it('signs out: what this browser keeps for one person goes too (the sell form’s pickups), at log-out and at a 401', async () => {
    const { useSessionStore } = await load();
    const { PRIVATE_KEYS } = await import('./session');
    const { api } = await import('~/api/client');
    const keep = () => {
      memory.set(PRIVATE_KEYS.sellPickup + 'u1', '{"phone":"0791234567","address":"Main St 2"}');
      memory.set(PRIVATE_KEYS.sellPickup + 'u2', '{}');
      memory.set('madmoon-device-id', 'abc');
    };
    keep();
    useSessionStore.getState().signIn(user);
    useSessionStore.getState().signOut();
    expect([...memory.keys()].filter(key => key.startsWith(PRIVATE_KEYS.sellPickup))).toEqual([]);
    expect(memory.get('madmoon-device-id')).toBe('abc');

    keep();
    useSessionStore.getState().signIn(user);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED' } }), { status: 401 }));
    await expect(api.get('/me/orders')).rejects.toThrow();
    expect([...memory.keys()].filter(key => key.startsWith(PRIVATE_KEYS.sellPickup))).toEqual([]);
  });
});
