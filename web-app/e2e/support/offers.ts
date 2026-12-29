// Helpers for offers.spec.ts (W5.2). Each test has a seller of its own with a fixed-price listing of its
// own (Kids → Toys, a unique title: no other spec counts it), and a new buyer, so the four views never
// share a conversation, and no demo account's log-in limit is touched.
import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Browser, type Page, type TestInfo } from '@playwright/test';
import { API_URL } from './fixtures';
import { DESCRIPTION, photo } from './sell';

const CODE = '123456';
export const PASSWORD = 'Offer-check-2026';
export const ASKING_FILS = 50_000;

/** A new customer, signed up through the API like the phone app: their email and token. */
export async function newSeller(request: APIRequestContext, name: string): Promise<{ email: string; token: string }> {
  const email = `seller-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  expect((await request.post(`${API_URL}/auth/send-otp`, { data: { email } })).status(), 'asking for the emailed code').toBe(204);
  const answer = await request.post(`${API_URL}/auth/signup`, { data: { name, email, password: PASSWORD, code: CODE, acceptTerms: true } });
  expect(answer.status(), `signing up ${email}`).toBe(201);
  return { email, token: ((await answer.json()) as { token: string }).token };
}

/** Lists a fixed-price toy at 50 JOD for this seller; returns its id. */
export async function listFixed(request: APIRequestContext, token: string, label: string): Promise<string> {
  const headers = { Authorization: `Bearer ${token}` };
  const uploaded = await request.post(`${API_URL}/uploads/listing-photo`, {
    headers,
    multipart: { photo: { name: 'toy-1.png', mimeType: 'image/png', buffer: readFileSync(photo('toy-1.png')) } },
  });
  expect(uploaded.status(), 'uploading the photo').toBe(201);
  const { url } = (await uploaded.json()) as { url: string };
  const title = `Offer train ${label} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const answer = await request.post(`${API_URL}/listings`, {
    headers,
    data: {
      category: 'kids',
      type: 'toys',
      titleAr: title,
      titleEn: title,
      priceFils: ASKING_FILS,
      imageUrls: [url],
      condition: 'good',
      description: DESCRIPTION,
      locationId: 'amman-khalda',
      saleType: 'fixed',
      pickup: { phone: '0791234567', address: 'Wasfi Al-Tal St, building 40, 2nd floor' },
    },
  });
  expect(answer.status(), 'listing the toy').toBe(201);
  return ((await answer.json()) as { id: string }).id;
}

/** A second browser in the same view (size, language), signed in as the seller with the website's cookie. */
export async function sellerBrowser(browser: Browser, testInfo: TestInfo, baseURL: string, email: string): Promise<Page> {
  const { viewport, isMobile, hasTouch, deviceScaleFactor, locale } = testInfo.project.use;
  const context = await browser.newContext({ baseURL, viewport, isMobile, hasTouch, deviceScaleFactor, locale });
  const page = await context.newPage();
  await page.route(/^https:\/\/images\.unsplash\.com\//, route =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"/>' }),
  );
  const answer = await page.request.post(`${API_URL}/auth/login`, {
    data: { email, password: PASSWORD },
    headers: { Origin: new URL(baseURL).origin, 'X-Requested-With': 'madmoon-web' },
  });
  expect(answer.status(), `signing in as ${email}`).toBe(200);
  return page;
}

declare global {
  interface Window {
    __madmoonLive: { getState: () => { connected: boolean } };
    __samePage?: boolean;
  }
}

/** Waits until this page's account socket is up, so what changes next arrives live. */
export async function liveUp(page: Page) {
  await expect.poll(() => page.evaluate(() => window.__madmoonLive.getState().connected), { timeout: 15_000 }).toBe(true);
}

/** Marks the page, so a test can tell later that it was never loaded again. */
export const markPage = (page: Page) => page.evaluate(() => Object.assign(window, { __samePage: true }));
export const samePage = (page: Page) => page.evaluate(() => window.__samePage === true);

/** The frame's Chats link (the tab bar on a phone, the top bar on a computer): the one on screen. */
export const chatsLink = (page: Page, lang: string) => page.locator(`a[href="/${lang}/chats"]:visible`).first();

/** The page is no wider than the screen: nothing sticks out sideways (a phone would zoom the page out). */
export async function fitsScreen(page: Page) {
  // The view's own width: a phone stretches innerWidth to fit what sticks out, so that can't be the measure.
  const screen = page.viewportSize()!.width;
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scroll, 'the page’s width').toBeLessThanOrEqual(screen);
}
