// Helpers for auctions.spec.ts (W3.5): what the API says about an auction, a bidder of the test's own
// (a new customer signed up through the API as the phone app does, with a token and no cookie), and a
// bid placed the way the app places one.
import { expect, type APIRequestContext, type TestInfo } from '@playwright/test';
import { API_URL } from './fixtures';

const CODE = '123456';

export type AuctionDto = {
  id: string;
  title: { ar: string; en: string };
  priceFils: number;
  auction: { endsAt: string; bidCount: number; incrementFils: number };
};

/**
 * Each view bids on an auction of its own, so the four views running side by side never race for the
 * same minimum bid. None of these is one another spec names (Home shows the soonest-ending,
 * auction-mobiles; the browse spec counts mobiles).
 */
const AUCTION_FOR: Record<string, string> = {
  'phone-ar': 'auction-hobbies',
  'phone-en': 'auction-furniture',
  'computer-ar': 'auction-kids',
  'computer-en': 'auction-appliances',
};

export const auctionFor = (testInfo: TestInfo) => AUCTION_FOR[testInfo.project.name] ?? 'auction-hobbies';

export async function getAuction(request: APIRequestContext, id: string): Promise<AuctionDto> {
  const answer = await request.get(`${API_URL}/listings/${id}`);
  expect(answer.status(), `GET /listings/${id}`).toBe(200);
  return (await answer.json()) as AuctionDto;
}

/** A new customer, signed up through the API like the phone app: returns their token. */
export async function newBidder(request: APIRequestContext, name: string): Promise<string> {
  const email = `bidder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  expect((await request.post(`${API_URL}/auth/send-otp`, { data: { email } })).status(), 'asking for the emailed code').toBe(204);
  const answer = await request.post(`${API_URL}/auth/signup`, {
    data: { name, email, password: 'Bid-check-2026', code: CODE, acceptTerms: true },
  });
  expect(answer.status(), `signing up ${email}`).toBe(201);
  return ((await answer.json()) as { token: string }).token;
}

/** Bids the minimum (the current bid + the step) on `id`; returns the amount. */
export async function placeBid(request: APIRequestContext, token: string, id: string): Promise<number> {
  const { priceFils, auction } = await getAuction(request, id);
  const amountFils = priceFils + auction.incrementFils;
  const answer = await request.post(`${API_URL}/listings/${id}/bids`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { amountFils },
  });
  expect(answer.status(), `bidding ${amountFils} fils on ${id}`).toBe(201);
  return amountFils;
}

/** 465000 fils → "465", as Price writes the amount. */
export const jodText = (fils: number) => String(fils / 1000);
