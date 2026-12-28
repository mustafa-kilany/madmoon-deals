// Helpers for e2e/saved.spec.ts (W5.1). `sellToNewBuyer`: a seeded listing sold for real through the
// test API, the way e2e/support/listing.ts does it (copied, not shared, so neither spec can break the
// other): a new customer of its own (signed up through the API, so no demo buyer's log-ins are used)
// orders it and pays with a pretend card (PAYMENT_MODE=fake), an admin gives it to the demo courier
// (ADMIN_2FA=off on the test API), who picks it up and confirms the delivery with the buyer's PIN.
//
// Two views may sell the same listing at once: every step may find it already done (a second order or
// payment is refused), and the listing's status is the check.
import type { APIRequestContext } from '@playwright/test';
import { NEW_CUSTOMER_PASSWORD } from './accounts';
import { API_URL, DEMO_PASSWORD, expect } from './fixtures';

const COURIER = 'courier@madmoondeals.com';
const ADMIN = 'admin@madmoondeals.com';
const CODE = '123456';
const DELIVERY = { name: 'Rami', phone: '0791234567', cityId: 'salt', address: 'Main St, building 2' };

type Status = 'active' | 'reserved' | 'sold';
type Auth = { id: string; headers: { Authorization: string } };

export async function listingStatus(request: APIRequestContext, id: string): Promise<Status> {
  const answer = await request.get(`${API_URL}/listings/${id}`);
  if (answer.status() === 404) return 'sold'; // a sold listing is deleted
  return ((await answer.json()) as { status: Status }).status;
}

/** A listing's title in both languages, as its card shows it. */
export async function listingTitle(request: APIRequestContext, id: string): Promise<{ ar: string; en: string }> {
  return ((await (await request.get(`${API_URL}/listings/${id}`)).json()) as { title: { ar: string; en: string } }).title;
}

/** A new customer with a token, as the phone app signs up (no website Origin: the answer carries the token). */
async function newBuyer(request: APIRequestContext): Promise<Auth> {
  const email = `saved-buyer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  expect((await request.post(`${API_URL}/auth/send-otp`, { data: { email } })).status(), 'asking for the code').toBe(204);
  const answer = await request.post(`${API_URL}/auth/signup`, {
    data: { name: 'Rami', email, password: NEW_CUSTOMER_PASSWORD, code: CODE, acceptTerms: true },
  });
  expect(answer.status(), `signing up as ${email}`).toBe(201);
  const { token, user } = (await answer.json()) as { token: string; user: { id: string } };
  return { id: user.id, headers: { Authorization: `Bearer ${token}` } };
}

async function login(request: APIRequestContext, email: string, path = '/auth/login'): Promise<Auth> {
  const answer = await request.post(`${API_URL}${path}`, { data: { email, password: DEMO_PASSWORD } });
  expect(answer.status(), `signing in as ${email}`).toBe(200);
  const { token, user } = (await answer.json()) as { token: string; user?: { id: string } };
  return { id: user?.id ?? '', headers: { Authorization: `Bearer ${token}` } };
}

/** Sold: paid and delivered. */
export async function sellToNewBuyer(request: APIRequestContext, id: string) {
  if ((await listingStatus(request, id)) === 'active') {
    const buyer = await newBuyer(request);
    const order = await request.post(`${API_URL}/orders`, { headers: buyer.headers, data: { listingId: id, delivery: DELIVERY } });
    if (order.ok()) {
      const { id: orderId } = (await order.json()) as { id: string };
      await request.post(`${API_URL}/orders/${orderId}/pay`, { headers: buyer.headers, data: { cardToken: 'mock_visa_4242' } });
      const orders = (await (await request.get(`${API_URL}/me/orders`, { headers: buyer.headers })).json()) as {
        id: string;
        status: string;
        pin?: string;
      }[];
      const paid = orders.find(o => o.id === orderId && o.status === 'escrow_held');
      if (paid?.pin) {
        const admin = await login(request, ADMIN, '/admin/auth/login');
        const courier = await login(request, COURIER);
        await request.post(`${API_URL}/admin/orders/${orderId}/assign`, { headers: admin.headers, data: { courierId: courier.id } });
        await request.post(`${API_URL}/courier/deliveries/${orderId}/picked-up`, { headers: courier.headers });
        await request.post(`${API_URL}/courier/confirm-delivery`, { headers: courier.headers, data: { orderId, pin: paid.pin } });
      }
    }
  }
  await expect.poll(() => listingStatus(request, id), { message: `${id} sold`, timeout: 30_000 }).toBe('sold');
}
