// Helpers for the account page's spec (W4.4). Each test signs up a new customer of its own through the API
// (support/accounts.ts), so the browser holds that customer's cookie; these then act as that customer
// through the API, from the website's origin with its header (W1.2, W1.3), as the website would.
//
// An open order: the customer orders a seeded listing and pays with a pretend card (PAYMENT_MODE=fake),
// as support/listing.ts's buy() does for demo accounts. Each of the four views has listings of its own
// that no other spec names, counts or searches for (not vehicles: listing.spec.ts finds the Kia Cerato by
// name; not kids, mobiles or hobbies), so views running side by side never meet.
import type { Page } from '@playwright/test';
import { API_URL, expect } from './fixtures';

const DELIVERY = { name: 'Rania', phone: '0791234567', cityId: 'salt', address: 'Main St, building 2' };

const headersFor = (baseURL: string) => ({ Origin: new URL(baseURL).origin, 'X-Requested-With': 'madmoon-web' });

/** The view's own listings for an open order, first choice first (a retried test finds the first taken). */
const ORDER_LISTINGS: Record<string, string[]> = {
  'phone-ar': ['furniture-2', 'electronics-2'],
  'phone-en': ['furniture-3', 'electronics-3'],
  'computer-ar': ['fashion-1', 'appliances-2'],
  'computer-en': ['fashion-2', 'appliances-3'],
};

/** This browser's customer orders and pays for one of the view's listings: an order in escrow. */
export async function openAnOrder(page: Page, baseURL: string, project: string): Promise<string> {
  const headers = headersFor(baseURL);
  for (const listingId of ORDER_LISTINGS[project] ?? []) {
    const order = await page.request.post(`${API_URL}/orders`, { headers, data: { listingId, delivery: DELIVERY } });
    if (!order.ok()) continue; // already bought by an earlier try
    const { id } = (await order.json()) as { id: string };
    const paid = await page.request.post(`${API_URL}/orders/${id}/pay`, { headers, data: { cardToken: 'mock_visa_4242' } });
    expect(paid.ok(), `paying for ${listingId}`).toBe(true);
    const orders = (await (await page.request.get(`${API_URL}/me/orders`)).json()) as { id: string; status: string }[];
    expect(orders.find(o => o.id === id)?.status, 'the order is paid and waiting').toBe('escrow_held');
    return id;
  }
  throw new Error(`No listing left to order for ${project}`);
}

/** This browser's customer blocks a demo seller; returns the name the blocked list shows. */
export async function blockASeller(page: Page, baseURL: string): Promise<string> {
  const { sellerId } = (await (await page.request.get(`${API_URL}/listings/fashion-0`)).json()) as { sellerId: string };
  const blocked = await page.request.post(`${API_URL}/me/blocked`, { headers: headersFor(baseURL), data: { userId: sellerId } });
  expect(blocked.status(), 'blocking a seller').toBe(204);
  const list = (await (await page.request.get(`${API_URL}/me/blocked`)).json()) as { id: string; name: string }[];
  const person = list.find(p => p.id === sellerId);
  expect(person, 'the seller is on the blocked list').toBeTruthy();
  return person!.name;
}

/** Who the API says this browser is: the user, or null when the session has ended. */
export async function whoAmI(page: Page): Promise<{ name: string; cityId: string; avatarUrl: string; card?: { last4: string } } | null> {
  const answer = await page.request.get(`${API_URL}/me`);
  return answer.ok() ? ((await answer.json()) as { name: string; cityId: string; avatarUrl: string; card?: { last4: string } }) : null;
}

/** A real JPEG, drawn by the browser itself (no picture file kept in the repository). */
export async function testJpeg(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const context = canvas.getContext('2d')!;
    // Squares in many shades: enough detail for a real-sized file (the API refuses one under 1 KB).
    for (let x = 0; x < 400; x += 20)
      for (let y = 0; y < 400; y += 20) {
        context.fillStyle = `rgb(${x % 256}, ${y % 256}, ${(x + y) % 256})`;
        context.fillRect(x, y, 20, 20);
      }
    return canvas.toDataURL('image/jpeg', 0.9);
  });
  return Buffer.from(dataUrl.split(',')[1]!, 'base64');
}
