// Helpers for bidding.spec.ts (W5.3). Each test bids on an auction of its own, listed through the API by a
// new seller (Kids → Toys, a unique title: no other spec counts it), so the four views never race for the
// same minimum and no seeded auction another spec names is touched.
//
// The end of an auction can't be reached through the API (it ends 1 hour to 14 days after listing), so
// moving it uses the backend's own test script, the one the app's Maestro flows use
// (backend/scripts/e2e-end-auction.ts), on this run's test database only: the script refuses any
// database whose name doesn't end in _test, and so does this helper.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, type APIRequestContext, type Browser, type Page, type TestInfo } from '@playwright/test';
import { signUpNewCustomer } from './accounts';
import { getAuction, newBidder } from './auctions';
import { API_URL, waitUntilStarted } from './fixtures';
import { DESCRIPTION, photo } from './sell';

export const START_FILS = 20_000;
export const STEP_FILS = 2_000;
/** How every auction this spec lists is titled (steadyAuction skips them: this spec ends them). */
export const BID_TRAIN = 'Bid train';

/** Lists an auction (20 JOD, step 2 JOD, ending in a little over an hour) for a new seller; returns its id. */
export async function listAuction(request: APIRequestContext, sellerToken: string, label: string): Promise<string> {
  const headers = { Authorization: `Bearer ${sellerToken}` };
  const uploaded = await request.post(`${API_URL}/uploads/listing-photo`, {
    headers,
    multipart: { photo: { name: 'toy-1.png', mimeType: 'image/png', buffer: readFileSync(photo('toy-1.png')) } },
  });
  expect(uploaded.status(), 'uploading the photo').toBe(201);
  const { url } = (await uploaded.json()) as { url: string };
  const title = `${BID_TRAIN} ${label} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const answer = await request.post(`${API_URL}/listings`, {
    headers,
    data: {
      category: 'kids',
      type: 'toys',
      titleAr: title,
      titleEn: title,
      priceFils: START_FILS,
      incrementFils: STEP_FILS,
      imageUrls: [url],
      condition: 'good',
      description: DESCRIPTION,
      locationId: 'amman-khalda',
      saleType: 'auction',
      auctionEndsAt: new Date(Date.now() + 65 * 60_000).toISOString(),
      pickup: { phone: '0791234567', address: 'Wasfi Al-Tal St, building 40, 2nd floor' },
    },
  });
  expect(answer.status(), 'listing the auction').toBe(201);
  return ((await answer.json()) as { id: string }).id;
}

/** A seller of the test's own and their auction. */
export async function ownAuction(request: APIRequestContext, label: string) {
  const token = await newBidder(request, 'Seller Sami');
  return { id: await listAuction(request, token, label), token };
}

const backendDir = () => resolve(process.env.E2E_BACKEND_DIR ?? join(process.cwd(), '../backend'));

/** This run's test database (e2e/run.cjs builds it the same way). */
function testDatabaseUrl() {
  const name = process.env.E2E_DB ?? 'madmoon_web_e2e_test';
  if (!/^[a-z0-9_]+_test$/.test(name)) throw new Error(`Not a test database: ${name}`);
  const env = readFileSync(join(backendDir(), '.env'), 'utf8');
  const url = new URL(env.match(/^DATABASE_URL="?([^"\r\n]+)"?/m)![1]!);
  url.pathname = `/${name}`;
  return url.toString();
}

/** The backend's test script: with `seconds`, the auction now ends that many seconds from now; without, it ends now and is closed (the highest bidder wins). */
export function moveEnd(id: string, seconds?: number) {
  // It goes through a shell (npx on Windows): only a listing id's own characters.
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Not a listing id: ${id}`);
  const args = ['tsx', 'scripts/e2e-end-auction.ts', id, ...(seconds === undefined ? [] : [String(seconds)])];
  return execFileSync('npx', args, {
    cwd: backendDir(),
    env: { ...process.env, DATABASE_URL: testDatabaseUrl(), LOG_LEVEL: 'warn' },
    shell: true,
    stdio: ['ignore', 'pipe', 'inherit'],
  }).toString();
}

/** A second browser in the same view (size, language), signed up as a new customer. */
export async function secondBidder(browser: Browser, testInfo: TestInfo, baseURL: string, name: string): Promise<Page> {
  const { viewport, isMobile, hasTouch, deviceScaleFactor, locale } = testInfo.project.use;
  const context = await browser.newContext({ baseURL, viewport, isMobile, hasTouch, deviceScaleFactor, locale });
  const page = await context.newPage();
  await page.route(/^https:\/\/images\.unsplash\.com\//, route =>
    route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"/>' }),
  );
  await signUpNewCustomer(page, baseURL, name);
  return page;
}

/** Opens the auction and waits for its live socket and first catch-up. */
export async function openLive(page: Page, lang: string, id: string) {
  const socket = page.waitForEvent('websocket', ws => ws.url().endsWith(`/listings/${id}/live`));
  const caughtUp = page.waitForResponse(r => r.url() === `${API_URL}/listings/${id}/bids` && r.ok());
  await page.goto(`/${lang}/listing/${id}`);
  await waitUntilStarted(page);
  await socket;
  await caughtUp;
}

/** One of bidding.spec's own auctions (its title, in either language, starts "Bid train"). */
export function isBidTrain(item: { title?: unknown }): boolean {
  const titles = typeof item.title === 'string' ? [item.title] : Object.values(item.title ?? {});
  return titles.some(title => typeof title === 'string' && title.startsWith(BID_TRAIN));
}

/**
 * The first of these auctions that ends more than 10 minutes from now and isn't one of bidding.spec's
 * own. While bidding.spec runs, its own auction is the soonest-ending one for a few seconds and then
 * closes (and any of them may be ended at any moment), so the specs that pick "the soonest"
 * (auctions.spec, home.spec) take one that is still there a moment later.
 */
export function steadyAuction<T extends { auction?: { endsAt: string }; title?: unknown }>(items: readonly T[]): T {
  const found = items.find(
    item => !!item.auction && !isBidTrain(item) && Date.parse(item.auction.endsAt) - Date.now() > 10 * 60_000,
  );
  if (!found) throw new Error('No live auction ends more than 10 minutes from now');
  return found;
}

export { getAuction };
