// Live updates with a pretend WebSocket and a pretend tab: what arrives lands in the cache, and the
// connection closes while the tab is hidden and opens again when it's back.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bid, Item } from '@app/lib/types';
import { startLiveAccount, startLiveAuction } from './live';
import { makeQueryClient, queryKeys } from './queryClient';

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  closed = false;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  send(message: unknown) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  close() {
    this.closed = true;
    this.readyState = 3;
  }
}

/** A tab that can be hidden and shown. */
function fakeTab() {
  const tab = new EventTarget() as Document & { show: () => void; hide: () => void };
  let state: DocumentVisibilityState = 'visible';
  Object.defineProperty(tab, 'visibilityState', { get: () => state });
  tab.hide = () => {
    state = 'hidden';
    tab.dispatchEvent(new Event('visibilitychange'));
  };
  tab.show = () => {
    state = 'visible';
    tab.dispatchEvent(new Event('visibilitychange'));
  };
  return tab;
}

const latest = () => FakeSocket.all.at(-1)!;
const open = () => FakeSocket.all.filter(socket => !socket.closed);

beforeEach(() => {
  FakeSocket.all = [];
  vi.stubGlobal('WebSocket', FakeSocket);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the account socket', () => {
  it('connects to /me/live on the API', () => {
    const stop = startLiveAccount(makeQueryClient(), () => {}, fakeTab());
    expect(latest().url).toBe('ws://localhost:4000/v1/me/live');
    stop();
  });

  it('a chat event refreshes the chats and offers', () => {
    const client = makeQueryClient();
    client.setQueryData(queryKeys.chats, []);
    client.setQueryData(queryKeys.offer('o1'), { id: 'o1' });
    client.setQueryData(queryKeys.item('mobiles-0'), { id: 'mobiles-0' });
    const stop = startLiveAccount(client, () => {}, fakeTab());
    latest().readyState = 1; // up, without the catch-up that opening does
    latest().send({ type: 'chat', chatId: 'c1' });
    expect(client.getQueryState(queryKeys.chats)?.isInvalidated).toBe(true);
    expect(client.getQueryState(queryKeys.offer('o1'))?.isInvalidated).toBe(true);
    expect(client.getQueryState(queryKeys.item('mobiles-0'))?.isInvalidated).toBe(false);
    stop();
  });

  it('catches up when it connects: chats, support and notifications are refreshed', () => {
    const client = makeQueryClient();
    client.setQueryData(queryKeys.chats, []);
    client.setQueryData(queryKeys.support, {});
    client.setQueryData(queryKeys.notifications('ar'), {});
    const statuses: unknown[] = [];
    const stop = startLiveAccount(client, status => statuses.push(status), fakeTab());
    latest().open();
    expect(statuses.at(-1)).toEqual({ connected: true, trying: true });
    for (const key of [queryKeys.chats, queryKeys.support, queryKeys.notifications('ar')]) {
      expect(client.getQueryState(key)?.isInvalidated, String(key)).toBe(true);
    }
    stop();
  });

  it('closes while the tab is hidden and opens again when it’s back', () => {
    const tab = fakeTab();
    const statuses: { connected: boolean; trying: boolean }[] = [];
    const stop = startLiveAccount(makeQueryClient(), status => statuses.push(status), tab);
    latest().open();
    expect(open()).toHaveLength(1);

    tab.hide();
    expect(open()).toHaveLength(0);
    expect(statuses.at(-1)).toEqual({ connected: false, trying: false });

    tab.show();
    expect(open()).toHaveLength(1);
    expect(FakeSocket.all).toHaveLength(2);

    stop();
    expect(open()).toHaveLength(0);
    tab.show(); // after stop, nothing opens again
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('doesn’t connect while the tab starts hidden', () => {
    const tab = fakeTab();
    tab.hide();
    const stop = startLiveAccount(makeQueryClient(), () => {}, tab);
    expect(FakeSocket.all).toHaveLength(0);
    tab.show();
    expect(FakeSocket.all).toHaveLength(1);
    stop();
  });
});

describe('an auction’s socket', () => {
  const item = { id: 'auction-1', priceFils: 100_000, auction: { endsAt: 1_000, bidCount: 1, stepFils: 5_000 } } as unknown as Item;
  const oldBid = { id: 'b0', itemId: 'auction-1', bidderId: 'u0', bidderName: 'Sami', amountFils: 100_000, createdAt: 1 } as Bid;

  it('connects to the listing’s live address', () => {
    const stop = startLiveAuction(makeQueryClient(), 'auction 1/x', () => {}, fakeTab());
    expect(latest().url).toBe('ws://localhost:4000/v1/listings/auction%201%2Fx/live');
    stop();
  });

  it('a bid updates the listing’s price, its bid count and end, and the bids', async () => {
    const client = makeQueryClient();
    client.setQueryData(queryKeys.item('auction-1'), item);
    client.setQueryData(['bids', 'auction-1'], [oldBid]);
    const stop = startLiveAuction(client, 'auction-1', () => {}, fakeTab());
    latest().readyState = 1;
    latest().send({
      type: 'bid',
      bid: { id: 'b1', itemId: 'auction-1', bidderId: 'u1', bidderName: 'Ahmad', amountFils: 105_000, createdAt: '2026-12-01T10:00:00.000Z' },
      auctionEndsAt: '2026-12-01T10:05:00.000Z',
    });
    await vi.waitFor(() => expect(client.getQueryData<Item>(queryKeys.item('auction-1'))?.priceFils).toBe(105_000));
    const updated = client.getQueryData<Item>(queryKeys.item('auction-1'))!;
    expect(updated.auction).toMatchObject({ bidCount: 2, endsAt: Date.parse('2026-12-01T10:05:00.000Z') });
    expect(client.getQueryData<Bid[]>(['bids', 'auction-1'])!.map(bid => bid.id)).toEqual(['b1', 'b0']);
    stop();
  });

  it('ignores anything that isn’t a bid', async () => {
    const client = makeQueryClient();
    client.setQueryData(queryKeys.item('auction-1'), item);
    const stop = startLiveAuction(client, 'auction-1', () => {}, fakeTab());
    latest().send({ type: 'bid', bid: { id: 'b1', amountFils: 'a lot' } });
    latest().onmessage?.({ data: 'not json' });
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(client.getQueryData<Item>(queryKeys.item('auction-1'))?.priceFils).toBe(100_000);
    stop();
  });
});
