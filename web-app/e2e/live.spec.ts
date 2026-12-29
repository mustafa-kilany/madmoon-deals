// W2.5 against the real API: a chat message sent through the API reaches the website's cache within a
// second, through the cookie socket. (The test build exposes the cache and the socket's status:
// root.tsx and api/live.ts, VITE_E2E.)
import { API_URL, BUYER, DEMO_PASSWORD, expect, test } from './support/fixtures';

type Cache = {
  setQueryData: (key: unknown[], data: unknown) => void;
  getQueryState: (key: unknown[]) => { isInvalidated: boolean } | undefined;
};
declare global {
  interface Window {
    __madmoonQueryClient: Cache;
    __madmoonLive: { getState: () => { connected: boolean } };
  }
}

test('a chat message sent through the API reaches the open page within a second', async ({ page, request, lang, open, signIn }, testInfo) => {
  test.skip(testInfo.project.name !== 'computer-en', 'one view is enough for the connection');

  // The website, signed in with the cookie, its account socket up.
  await signIn();
  await open(`/${lang}`);
  await expect.poll(() => page.evaluate(() => window.__madmoonLive.getState().connected), { timeout: 10_000 }).toBe(true);

  // The same person on a phone (a token, no cookie) makes an offer: that starts a chat.
  const login = await request.post(`${API_URL}/auth/login`, { data: { email: BUYER, password: DEMO_PASSWORD } });
  const { token, user } = await login.json();
  const auth = { Authorization: `Bearer ${token}` };
  const { items } = await (await request.get(`${API_URL}/listings?format=fixed`)).json();
  const listing = items.find((item: { sellerId: string; refurbished?: unknown }) => item.sellerId !== user.id && !item.refurbished);
  const offer = await request.post(`${API_URL}/listings/${listing.id}/offers`, { headers: auth, data: { amountFils: listing.priceFils - 1_000 } });
  expect(offer.status()).toBe(201);
  const { chatId } = await offer.json();

  // A fresh copy of the chats in the website's cache, then a message from the phone.
  await page.waitForTimeout(500); // the offer's own event has arrived and been handled
  await page.evaluate(() => window.__madmoonQueryClient.setQueryData(['chats'], []));
  expect(await page.evaluate(() => window.__madmoonQueryClient.getQueryState(['chats'])?.isInvalidated)).toBe(false);

  const sent = Date.now();
  const message = await request.post(`${API_URL}/chats/${chatId}/messages`, { headers: auth, data: { text: 'Is this still available?' } });
  expect(message.status()).toBe(201);
  await expect
    .poll(() => page.evaluate(() => window.__madmoonQueryClient.getQueryState(['chats'])?.isInvalidated), { timeout: 1_000, intervals: [50] })
    .toBe(true);
  testInfo.annotations.push({ type: 'arrived after', description: `${Date.now() - sent} ms` });
});
