// Helpers for the listing page's spec (W3.4): put a seeded listing in the state a test needs, through the
// test API, the way it happens for real. Reserved: a demo account orders it and pays with a pretend
// card (PAYMENT_MODE=fake). Sold: then an admin gives it to the demo courier (ADMIN_2FA=off on
// the test API), who picks it up and confirms the delivery with the buyer's PIN.
//
// The test API allows 10 sign-ins per email in 15 minutes from one address, and the other specs sign the
// demo buyer (ahmad@) in already: these use demo sellers' accounts instead (demoAccounts), pay with a pretend
// card (mock_visa_4242), and sign in only while there is still something to do.
//
// The four views run side by side and may ask for the same listing at once, so every step is allowed to
// find it already done (a second payment or pick-up is refused); the listing's status is the check.
import type { APIRequestContext } from '@playwright/test';
import { API_URL, DEMO_PASSWORD, expect } from './fixtures';

const COURIER = 'courier@madmoondeals.com';
const ADMIN = 'admin@madmoondeals.com';
const DELIVERY = { name: 'Ahmad', phone: '0791234567', cityId: 'salt', address: 'Main St, building 2' };

type Status = 'active' | 'reserved' | 'sold';

async function login(request: APIRequestContext, email: string) {
  const answer = await request.post(`${API_URL}/auth/login`, { data: { email, password: DEMO_PASSWORD } });
  expect(answer.status(), `signing in as ${email}`).toBe(200);
  const { token, user } = (await answer.json()) as { token: string; user: { id: string } };
  return { id: user.id, headers: { Authorization: `Bearer ${token}` } };
}

async function adminLogin(request: APIRequestContext) {
  const answer = await request.post(`${API_URL}/admin/auth/login`, { data: { email: ADMIN, password: DEMO_PASSWORD } });
  expect(answer.status(), 'the admin signing in').toBe(200);
  const { token } = (await answer.json()) as { token: string };
  return { headers: { Authorization: `Bearer ${token}` } };
}

export async function listingStatus(request: APIRequestContext, id: string): Promise<Status> {
  return ((await (await request.get(`${API_URL}/listings/${id}`)).json()) as { status: Status }).status;
}

/** The seeded seller's email (backend/scripts/seed-listings.ts: user-<name> → <name>@demo.madmoondeals.com). */
export async function sellerEmailOf(request: APIRequestContext, id: string): Promise<string> {
  const { sellerId } = (await (await request.get(`${API_URL}/listings/${id}`)).json()) as { sellerId: string };
  return `${sellerId.replace(/^user-/, '')}@demo.madmoondeals.com`;
}

/** Demo accounts that sell none of the given listings, each a different person (for buying them). */
export async function demoAccounts(request: APIRequestContext, notSellersOf: string[]): Promise<string[]> {
  const avoid = new Set(await Promise.all(notSellersOf.map(id => sellerEmailOf(request, id))));
  const candidates = await Promise.all(['kids-0', 'fashion-0', 'furniture-0', 'appliances-0', 'electronics-0'].map(id => sellerEmailOf(request, id)));
  return [...new Set(candidates)].filter(email => !avoid.has(email));
}

/** One of them: the first, or the last (two tests that each sign in up to 4 times use different ones). */
export async function demoAccount(request: APIRequestContext, notSellersOf: string[], which: 'first' | 'last'): Promise<string> {
  const accounts = await demoAccounts(request, notSellersOf);
  const account = which === 'first' ? accounts[0] : accounts[accounts.length - 1];
  if (!account) throw new Error(`No demo account sells none of ${notSellersOf.join(', ')}`);
  return account;
}

/**
 * A shop's test report photo comes from the API's own address (/static/certificates/…). The test API is
 * plain http and the built site's security policy loads pictures from https only (src/security.ts,
 * "img-src 'self' https: data: blob:"), so the browser blocks it here; the real API is https. Only the
 * console message and the blocked request for that photo are let through.
 */
export const blockedReportPhoto = /static\/certificates\/[\w-]+\.(jpg|png|webp).*(Content Security Policy| csp$)/;

/** `email`'s paid order for this listing (ordering again returns the same unpaid order). */
async function buy(request: APIRequestContext, id: string, email: string) {
  const buyer = await login(request, email);
  if ((await listingStatus(request, id)) === 'active') {
    const order = await request.post(`${API_URL}/orders`, { headers: buyer.headers, data: { listingId: id, delivery: DELIVERY } });
    if (order.ok()) {
      const { id: orderId } = (await order.json()) as { id: string };
      await request.post(`${API_URL}/orders/${orderId}/pay`, { headers: buyer.headers, data: { cardToken: 'mock_visa_4242' } });
    }
  }
  const orders = (await (await request.get(`${API_URL}/me/orders`, { headers: buyer.headers })).json()) as {
    id: string;
    itemId: string;
    status: string;
    pin?: string;
  }[];
  return orders.find(o => o.itemId === id && (o.status === 'escrow_held' || o.status === 'completed'));
}

/** Paid, waiting for delivery. */
export async function reserve(request: APIRequestContext, id: string, buyer: string) {
  if ((await listingStatus(request, id)) === 'active') await buy(request, id, buyer);
  await expect.poll(() => listingStatus(request, id), { message: `${id} reserved` }).not.toBe('active');
}

/** Paid and delivered. */
export async function sell(request: APIRequestContext, id: string, buyer: string) {
  if ((await listingStatus(request, id)) === 'sold') return;
  const order = await buy(request, id, buyer);
  if ((await listingStatus(request, id)) !== 'sold' && order?.pin) {
    const admin = await adminLogin(request);
    const courier = await login(request, COURIER);
    await request.post(`${API_URL}/admin/orders/${order.id}/assign`, { headers: admin.headers, data: { courierId: courier.id } });
    await request.post(`${API_URL}/courier/deliveries/${order.id}/picked-up`, { headers: courier.headers });
    await request.post(`${API_URL}/courier/confirm-delivery`, { headers: courier.headers, data: { orderId: order.id, pin: order.pin } });
  }
  await expect.poll(() => listingStatus(request, id), { message: `${id} sold` }).toBe('sold');
}
