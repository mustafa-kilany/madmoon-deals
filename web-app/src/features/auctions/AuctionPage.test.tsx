// @vitest-environment jsdom
// An auction's public page and the won auctions (PLAN.md W3.5, DESIGN.md §6.5, §6.7): the price, the
// step, the number of bids and the bids newest first; no bid buttons (W5.3); a bid from the live socket
// moving the price, the list and (a late bid) the end; "Auction ended" at the end; the won list for a
// signed-in customer only, with Pay.
import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLiveBid } from '@app/services/negotiation/live';
import type { Bid, Item, User } from '@app/lib/types';
import { getQueryClient } from '~/api/queryClient';
import { useSessionStore } from '~/stores/session';
import { renderIn, wordsIn } from '~/test/render';
import { AuctionDetail, AuctionPage } from './AuctionPage';
import { BidHistory, bidTime } from './components/BidHistory';
import { WonAuctions } from './WonAuctions';

const en = wordsIn('en');
const ar = wordsIn('ar');
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const auction = (endsAt: number): Item => ({
  id: 'auction-hobbies',
  category: 'hobbies',
  title: { ar: 'مجموعة ليغو', en: 'LEGO collection' },
  priceFils: 60_000,
  imageUrl: 'https://example.com/a.jpg',
  condition: 'loved',
  seller: { ar: 'سامي', en: 'Sami' },
  sellerId: 'user-sami',
  description: 'A big box of bricks, sorted by colour, with the instructions for every set inside it.',
  status: 'active',
  type: 'toys',
  verified: true,
  location: { id: 'amman', name: { ar: 'عمّان', en: 'Amman' }, governorate: { ar: 'عمّان', en: 'Amman' } },
  saleType: 'auction',
  auction: { endsAt, bidCount: 2, incrementFils: 5_000 },
});

const bid = (id: string, amountFils: number, name: string): Bid => ({
  id,
  itemId: 'auction-hobbies',
  bidderId: `user-${id}`,
  bidderName: name,
  amountFils,
  createdAt: Date.UTC(2026, 11, 5, 11, 7),
});

const bids = [bid('b2', 60_000, 'Lina K.'), bid('b1', 55_000, 'Omar S.')];

/** A socket that never connects: the page's live hook runs, the test feeds bids into the cache itself. */
class QuietSocket {
  readyState = 0;
  close() {}
  send() {}
  addEventListener() {}
  removeEventListener() {}
  onopen = null;
  onclose = null;
  onmessage = null;
  onerror = null;
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify({ items: [], nextCursor: null, total: 0 }), { status: 200 })),
  );
  vi.stubGlobal('WebSocket', QuietSocket);
  useSessionStore.setState({ status: 'guest', user: null, hint: null });
});

afterEach(() => {
  cleanup();
  getQueryClient().clear();
  vi.unstubAllGlobals();
});

describe('an auction’s public page', () => {
  it('shows the title as the one h1, the current bid, the minimum, the step, the bids newest first, and no bid buttons', () => {
    renderIn('en', <AuctionDetail item={auction(Date.now() + 2 * DAY)} bids={bids} bidsLoading={false} reconnecting={false} />, {
      path: '/en/listing/auction-hobbies',
    });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'LEGO collection' })).toBeTruthy();
    expect(within(screen.getByTestId('current-bid')).getByText('60')).toBeTruthy();
    expect(screen.getByText(en('auctionBidding.minBidNote', { amount: '65 JOD' }))).toBeTruthy();
    expect(screen.getByText(en('web.auctions.step', { amount: '5 JOD' }))).toBeTruthy();
    expect(screen.getByTestId('bid-count').textContent).toBe(en('card.bids', { count: 2 }));
    const rows = within(screen.getByTestId('bid-history')).getAllByRole('listitem');
    expect(rows.map(row => row.textContent)).toEqual([expect.stringContaining('Lina K.'), expect.stringContaining('Omar S.')]);
    expect(screen.getByText(en('auctionBidding.extensionNote'))).toBeTruthy();
    // Placing bids is W5.3's.
    expect(screen.queryByRole('button', { name: en('auctionBidding.placeBid') })).toBeNull();
    expect(screen.queryByRole('textbox', { name: en('auctionBidding.yourBidJod') })).toBeNull();
  });

  it('before the first bid: "No bids placed yet"', () => {
    renderIn('ar', <AuctionDetail item={auction(Date.now() + DAY)} bids={[]} bidsLoading={false} reconnecting={false} />, {
      path: '/ar/listing/auction-hobbies',
    });
    expect(screen.getByText(ar('auctionBidding.noBidsYet'))).toBeTruthy();
  });

  it('ended: the countdown says so, and the page says the auction has ended', () => {
    renderIn('en', <AuctionDetail item={auction(Date.now() - 1000)} bids={bids} bidsLoading={false} reconnecting={false} />, {
      path: '/en/listing/auction-hobbies',
    });
    expect(within(screen.getByTestId('auction-clock')).getByText(en('time.ended'))).toBeTruthy();
    expect(screen.getByText(en('auctionBidding.ended'))).toBeTruthy();
    expect(screen.queryByText(en('auctionBidding.extensionNote'))).toBeNull();
  });

  it('the reconnecting banner while the socket is down (not once it has ended)', () => {
    renderIn('en', <AuctionDetail item={auction(Date.now() + DAY)} bids={bids} bidsLoading={false} reconnecting />, {
      path: '/en/listing/auction-hobbies',
    });
    expect(screen.getByRole('status').textContent).toBe(en('auctionBidding.reconnecting'));
    cleanup();
    renderIn('en', <AuctionDetail item={auction(Date.now() - 1000)} bids={bids} bidsLoading={false} reconnecting />, {
      path: '/en/listing/auction-hobbies',
    });
    expect(screen.queryByText(en('auctionBidding.reconnecting'))).toBeNull();
  });

  it('the last minute turns the countdown brick red', () => {
    renderIn('en', <AuctionDetail item={auction(Date.now() + 30_000)} bids={bids} bidsLoading={false} reconnecting={false} />, {
      path: '/en/listing/auction-hobbies',
    });
    expect(screen.getByTestId('auction-clock').className).toContain('bg-brand-secondary');
  });

  it('a bid from the live socket moves the price, the count and the list; a late one moves the end', async () => {
    const endsAt = Date.now() + 2 * DAY + 90 * 60_000; // "2d 1h"
    renderIn('en', <AuctionPage initial={auction(endsAt)} initialBids={bids} />, { path: '/en/listing/auction-hobbies', client: getQueryClient() });
    const clock = screen.getByTestId('auction-clock');
    expect(clock.textContent).toBe(en('time.left', { time: en('time.days', { days: 2, hours: 1 }) }));

    await act(() => applyLiveBid(getQueryClient(), bid('b3', 70_000, 'Rami T.'), endsAt + 3 * DAY));
    // The cache tells the page on its next tick.
    expect(await within(screen.getByTestId('current-bid')).findByText('70')).toBeTruthy();
    expect(screen.getByTestId('bid-count').textContent).toBe(en('card.bids', { count: 3 }));
    expect(within(screen.getByTestId('bid-history')).getAllByRole('listitem')[0]?.textContent).toContain('Rami T.');
    expect(clock.textContent).toBe(en('time.left', { time: en('time.days', { days: 5, hours: 1 }) }));
  });

  it("a bid's time is Jordan's clock, in 24 hours, the same in both languages' digits", () => {
    const at = Date.UTC(2026, 11, 5, 11, 7); // 14:07 in Amman
    const sameDay = Date.UTC(2026, 11, 5, 20, 0); // 23:00 in Amman, that day
    expect(bidTime(at, 'en', sameDay)).toBe('14:07');
    expect(bidTime(at, 'ar', sameDay)).toBe('14:07');
  });

  it('a bid from an earlier day shows its day too, in the page’s language', () => {
    const at = Date.UTC(2026, 11, 2, 11, 7); // 2 Dec, 14:07 in Amman
    const later = Date.UTC(2026, 11, 5, 9, 0);
    expect(bidTime(at, 'en', later)).toBe('2 Dec 14:07');
    expect(bidTime(at, 'ar', later)).toBe('2 كانون الأول 14:07');
    expect(bidTime(at, 'ar', later)).not.toBe(bidTime(at, 'en', later));
    // The same day in UTC, but past midnight in Amman: another day there.
    expect(bidTime(Date.UTC(2026, 11, 4, 20, 30), 'en', Date.UTC(2026, 11, 4, 22, 30))).toBe('4 Dec 23:30');
  });

  it('a page left open past midnight (in Amman) puts the day in front of the bids from before it', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(Date.UTC(2026, 11, 4, 20, 59, 58)); // 23:59:58 in Amman
    const bid = { id: 'b1', bidderName: 'Rami T.', amountFils: 70_000, createdAt: Date.UTC(2026, 11, 4, 20, 30) } as Bid; // 23:30
    renderIn('en', <BidHistory bids={[bid]} loading={false} />);
    const time = () => within(screen.getByTestId('bid-history')).getByText(/23:30/).textContent;
    act(() => {
      vi.advanceTimersByTime(1_000); // 23:59:59: the page's clock has ticked
    });
    expect(time()).toBe('23:30');
    act(() => {
      vi.advanceTimersByTime(2_000); // 00:00:01, the 5th
    });
    expect(time()).toBe('4 Dec 23:30');
    vi.useRealTimers();
  });
});

describe('won auctions, waiting for payment', () => {
  const won = { ...auction(Date.now() - DAY), priceFils: 95_000 };

  it('a guest sees nothing and asks for nothing', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    renderIn('en', <WonAuctions />, { path: '/en/auctions' });
    expect(screen.queryByText(en('auctionBidding.wonBanner'))).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('a signed-in customer sees each win, opening the auction, with Pay to checkout', async () => {
    useSessionStore.setState({ status: 'signedIn', user: { id: 'user-me', name: 'Me', role: 'customer' } as unknown as User, hint: null });
    const client = getQueryClient();
    client.setQueryData(['auctions-won'], [won]);
    renderIn('ar', <WonAuctions />, { path: '/ar/auctions', client });
    expect(await screen.findByText(ar('auctionBidding.wonBanner'))).toBeTruthy();
    expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual(['/ar/listing/auction-hobbies', '/ar/checkout/auction-hobbies']);
    expect(screen.getByRole('link', { name: `${ar('product.payNow')}: ${won.title.ar}` }).getAttribute('href')).toBe('/ar/checkout/auction-hobbies');
  });
});
