// @vitest-environment jsdom
// Bidding on an auction's page (PLAN.md W5.3, DESIGN.md §6.7): a guest is sent to sign in; Quick Add
// and your own amount; too low shows the app's message on the field and sends nothing; Place Bid sends
// the amount and shows nothing as placed before the server answers; highest or outbid; your own
// auction's note; the winner's Pay; the notice when a late bid moves the end.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bid, Item, User } from '@app/lib/types';
import { applyLiveBid } from '@app/services/negotiation/live';
import { getQueryClient } from '~/api/queryClient';
import { useSessionStore } from '~/stores/session';
import { useToastStore } from '~/stores/toast';
import { renderIn, wordsIn } from '~/test/render';
import { AuctionDetail, AuctionPage } from '../AuctionPage';
import { bidFils, standing } from './BidPanel';
import { endTime } from './LateBidNotice';

const en = wordsIn('en');
const ar = wordsIn('ar');
const DAY = 24 * 3_600_000;
const ME = 'user-me';

const auction = (endsAt: number, extra: Partial<Item> = {}): Item => ({
  id: 'auction-kids',
  category: 'kids',
  title: { ar: 'قطار خشبي', en: 'Wooden train' },
  priceFils: 20_000,
  imageUrl: 'https://example.com/a.jpg',
  condition: 'good',
  seller: { ar: 'سامي', en: 'Sami' },
  sellerId: 'user-sami',
  description: 'A wooden toy train with six cars, all wheels turn, no missing pieces at all.',
  status: 'active',
  type: 'toys',
  verified: true,
  location: { id: 'amman', name: { ar: 'عمّان', en: 'Amman' }, governorate: { ar: 'عمّان', en: 'Amman' } },
  saleType: 'auction',
  auction: { endsAt, bidCount: 1, incrementFils: 2_000 },
  ...extra,
});

const bid = (id: string, amountFils: number, bidderId: string): Bid => ({
  id,
  itemId: 'auction-kids',
  bidderId,
  bidderName: bidderId,
  amountFils,
  createdAt: Date.now() - 60_000,
});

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

const signedInAs = (id: string) =>
  useSessionStore.setState({ status: 'signedIn', user: { id, name: 'Me', role: 'customer' } as unknown as User, hint: null });

const page = (item: Item, bids: Bid[] = [], lang: 'en' | 'ar' = 'en') =>
  renderIn(lang, <AuctionDetail item={item} bids={bids} bidsLoading={false} reconnecting={false} />, { path: `/${lang}/listing/${item.id}` });

let posted: { url: string; body: unknown }[];
let answerBid: () => Promise<Response>;

beforeEach(() => {
  posted = [];
  answerBid = async () => new Response(JSON.stringify({ ...bid('b9', 25_000, ME), createdAt: new Date().toISOString() }), { status: 201 });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posted.push({ url, body: JSON.parse(String(init.body)) });
        return answerBid();
      }
      return new Response(JSON.stringify({ items: [], nextCursor: null, total: 0 }), { status: 200 });
    }),
  );
  vi.stubGlobal('WebSocket', QuietSocket);
  useSessionStore.setState({ status: 'guest', user: null, hint: null });
  useToastStore.setState({ toasts: [] });
});

afterEach(() => {
  cleanup();
  getQueryClient().clear();
  vi.unstubAllGlobals();
});

describe('bidding', () => {
  it('a guest is sent to sign in and back to this auction, with no bid controls', () => {
    page(auction(Date.now() + DAY));
    const signIn = screen.getByRole('link', { name: en('web.bidding.signIn') });
    expect(signIn.getAttribute('href')).toBe(`/en/account/sign-in?next=${encodeURIComponent('/en/listing/auction-kids')}`);
    expect(screen.queryByRole('button', { name: en('auctionBidding.placeBid') })).toBeNull();
    expect(screen.queryByRole('textbox', { name: en('auctionBidding.yourBidJod') })).toBeNull();
  });

  it('Quick Add puts the current bid + 1, 5, 10 or 25 JOD in the field', () => {
    signedInAs(ME);
    page(auction(Date.now() + DAY));
    const field = screen.getByRole('textbox', { name: en('auctionBidding.yourBidJod') });
    expect(field.getAttribute('dir')).toBe('ltr');
    expect(field.getAttribute('placeholder')).toBe('22');
    const quick = within(screen.getByRole('group', { name: en('auctionBidding.quickAdd') })).getAllByRole('button');
    expect(quick.map(b => b.textContent)).toEqual(['+1 JOD', '+5 JOD', '+10 JOD', '+25 JOD']);
    fireEvent.click(quick[0]!);
    expect((field as HTMLInputElement).value).toBe('21');
    fireEvent.click(quick[1]!);
    expect((field as HTMLInputElement).value).toBe('25');
    fireEvent.click(quick[3]!);
    expect((field as HTMLInputElement).value).toBe('45');
  });

  it('too low (or not an amount) shows the app’s message on the field and sends nothing', () => {
    signedInAs(ME);
    page(auction(Date.now() + DAY), [], 'ar');
    const field = screen.getByRole('textbox', { name: ar('auctionBidding.yourBidJod') });
    const message = ar('auctionBidding.minBidNote', { amount: '22 د.أ' });
    for (const typed of ['21.5', '', 'abc']) {
      fireEvent.change(field, { target: { value: typed } });
      fireEvent.click(screen.getByRole('button', { name: ar('auctionBidding.placeBid') }));
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBe(message);
    }
    expect(posted).toEqual([]);
    // Typing again clears it.
    fireEvent.change(field, { target: { value: '22' } });
    expect(field.getAttribute('aria-invalid')).not.toBe('true');
  });

  it('Place Bid sends the amount in fils, and nothing shows as placed until the server says so', async () => {
    signedInAs(ME);
    let answer!: (response: Response) => void;
    answerBid = () => new Promise(resolve => (answer = resolve));
    page(auction(Date.now() + DAY));
    const field = screen.getByRole('textbox', { name: en('auctionBidding.yourBidJod') });
    fireEvent.change(field, { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: en('auctionBidding.placeBid') }));
    await waitFor(() => expect(posted).toEqual([{ url: expect.stringMatching(/\/listings\/auction-kids\/bids$/), body: { amountFils: 25_000 } }]));
    expect(screen.getByRole('button', { name: en('auctionBidding.placeBid') }).getAttribute('aria-busy')).toBe('true');
    expect(useToastStore.getState().toasts).toEqual([]);
    expect(within(screen.getByTestId('current-bid')).getByText('20')).toBeTruthy();

    answer(new Response(JSON.stringify({ ...bid('b9', 25_000, ME), createdAt: new Date().toISOString() }), { status: 201 }));
    await waitFor(() => expect(useToastStore.getState().toasts.map(t => t.message)).toEqual([en('auctionBidding.bidSuccess')]));
    expect((field as HTMLInputElement).value).toBe('');
  });

  it('a bid the server refuses shows its message on the field', async () => {
    signedInAs(ME);
    answerBid = async () => new Response(JSON.stringify({ error: { code: 'VALIDATION', message: 'Bid at least 30000 fils' } }), { status: 422 });
    page(auction(Date.now() + DAY));
    const field = screen.getByRole('textbox', { name: en('auctionBidding.yourBidJod') });
    fireEvent.change(field, { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: en('auctionBidding.placeBid') }));
    await waitFor(() => expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBe(en('web.bidding.tooLowNow')));
  });

  it('once you have bid: the highest bidder, or outbid', () => {
    signedInAs(ME);
    page(auction(Date.now() + DAY), [bid('b2', 22_000, ME), bid('b1', 20_000, 'user-x')]);
    expect(screen.getByTestId('bid-standing').textContent).toBe(en('web.bidding.highest'));
    cleanup();
    page(auction(Date.now() + DAY), [bid('b3', 24_000, 'user-x'), bid('b2', 22_000, ME)]);
    expect(screen.getByTestId('bid-standing').textContent).toBe(en('web.bidding.outbid'));
    cleanup();
    page(auction(Date.now() + DAY), [bid('b3', 24_000, 'user-x')]);
    expect(screen.queryByTestId('bid-standing')).toBeNull();
    expect(standing([], undefined)).toBeUndefined();
  });

  it('your own auction: the app’s note instead of the controls', () => {
    signedInAs('user-sami');
    page(auction(Date.now() + DAY));
    expect(screen.getByText(en('listing.yours'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: en('auctionBidding.placeBid') })).toBeNull();
    expect(screen.queryByRole('link', { name: en('web.bidding.signIn') })).toBeNull();
  });

  it('ended: the winner sees Pay → checkout; anyone else that it ended, and no controls', () => {
    const ended = auction(Date.now() - 1000, { priceFils: 40_000, auction: { endsAt: Date.now() - 1000, bidCount: 3, incrementFils: 2_000, winnerId: ME } });
    signedInAs(ME);
    page(ended);
    expect(screen.getByText(en('auctionBidding.won'))).toBeTruthy();
    expect(screen.getByRole('link', { name: en('product.payNow') }).getAttribute('href')).toBe('/en/checkout/auction-kids');
    expect(screen.queryByRole('button', { name: en('auctionBidding.placeBid') })).toBeNull();
    cleanup();
    signedInAs('user-x');
    page(ended);
    expect(screen.getByText(en('auctionBidding.ended'))).toBeTruthy();
    expect(screen.queryByRole('link', { name: en('product.payNow') })).toBeNull();
    expect(screen.queryByRole('button', { name: en('auctionBidding.placeBid') })).toBeNull();
  });

  it('a late bid that moves the end shows the notice, with the new end, on the clock too', async () => {
    const endsAt = Date.now() + 30_000;
    renderIn('en', <AuctionPage initial={auction(endsAt)} initialBids={[]} />, { path: '/en/listing/auction-kids', client: getQueryClient() });
    expect(screen.queryByTestId('late-bid-notice')).toBeNull();
    await act(() => applyLiveBid(getQueryClient(), bid('b5', 22_000, 'user-x'), endsAt + 45_000));
    const notice = await screen.findByTestId('late-bid-notice');
    expect(notice.textContent).toBe(en('web.bidding.extended', { time: `⁦${endTime(endsAt + 45_000, 'en')}⁩` }));
    expect(notice.getAttribute('role')).toBe('status');
    expect(screen.getByTestId('auction-clock').getAttribute('data-ends-at')).toBe(String(endsAt + 45_000));
  });

  it('reads amounts as the app does', () => {
    expect(bidFils('26.5')).toBe(26_500);
    expect(bidFils(' 30 ')).toBe(30_000);
    expect(bidFils('0')).toBeUndefined();
    expect(bidFils('')).toBeUndefined();
    expect(bidFils('x')).toBeUndefined();
  });
});
