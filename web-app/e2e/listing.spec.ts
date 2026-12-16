// W3.4: the listing page (PLAN.md W3.4 Done when, DESIGN.md §6.6), in the four views, against the test
// API's seeded listings. Reserved and sold listings are made for real through the API (support/listing.ts).
import type { APIRequestContext, Page } from '@playwright/test';
import { API_URL, expect, test } from './support/fixtures';
import { acceptCurrentTerms } from './support/terms';
import { demoAccount, reserve, sell, sellerEmailOf } from './support/listing';

/** A seeded listing's id, found by its English title (the app's mock catalog). */
async function idOf(request: APIRequestContext, query: string, extra = '') {
  const { items } = (await (await request.get(`${API_URL}/listings?q=${encodeURIComponent(query)}${extra}`)).json()) as {
    items: { id: string; saleType: string }[];
  };
  const fixed = items.find(item => item.saleType === 'fixed');
  expect(fixed, `a listing for "${query}"`).toBeTruthy();
  return fixed!.id;
}

// The app's 10-product screenshot shows this one.
const kia = (request: APIRequestContext) => idOf(request, 'Kia Cerato');
// The two listings the specs take off sale (hobbies, which no other page's spec looks at).
const RESERVED = 'hobbies-2';
const SOLD = 'hobbies-3';

/** A full-page screenshot without the phone's fixed buy bar, which would cover the middle of it. */
async function pageShot(page: Page, shot: (name: string) => Promise<void>, name: string) {
  const bar = page.getByTestId('buy-bar');
  await bar.evaluate(element => element.style.setProperty('visibility', 'hidden'));
  await shot(name);
  await bar.evaluate(element => element.style.removeProperty('visibility'));
}

test('a listing on sale: rendered on the server, indexed, counted and remembered', async ({ page, request, lang, open, t, shot }) => {
  const id = await kia(request);
  const before = (await (await request.get(`${API_URL}/listings/${id}`)).json()) as { title: { ar: string; en: string }; views: number };
  const title = before.title[lang];

  // The server sends the whole page: the title and the buy buttons are in the HTML itself.
  const html = await (await request.get(`/${lang}/listing/${id}`)).text();
  expect(html).toContain(title);
  expect(html).toContain(t('product.payNow'));

  const view = page.waitForRequest(r => r.method() === 'POST' && r.url() === `${API_URL}/listings/${id}/views`);
  await open(`/${lang}/listing/${id}`);
  await view;

  // The title and the price (W3.6: e2e/seo.spec.ts checks the rest of the head).
  const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await expect(page).toHaveTitle(new RegExp(`^${literal(title)} – .+ \\| ${literal(t('common.appName'))}$`));
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.getByRole('img', { name: title })).toBeVisible();
  await expect(page.getByRole('link', { name: t('product.payNow') })).toBeVisible();
  await expect(page.getByRole('link', { name: t('product.makeOffer') })).toBeVisible();
  await expect(page.getByRole('heading', { name: t('product.similar') })).toBeVisible();

  // Added to recently viewed (kept in this browser), and the view counted.
  await expect
    .poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('history') ?? '{}') as { state?: { recentItemIds?: string[] } }).state?.recentItemIds))
    .toContain(id);
  await expect.poll(async () => ((await (await request.get(`${API_URL}/listings/${id}`)).json()) as { views: number }).views).toBeGreaterThan(before.views);

  await pageShot(page, shot, 'W3.4-listing');
});

test('on a phone the buy bar is fixed at the bottom and fits in 96 px; on a computer the buttons sit in the column', async ({ page, request, lang, open, t }, testInfo) => {
  await open(`/${lang}/listing/${await kia(request)}`);
  const bar = page.getByTestId('buy-bar');
  if (testInfo.project.name.startsWith('phone')) {
    await expect(bar).toBeVisible();
    const box = (await bar.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.height).toBeLessThanOrEqual(96);
    expect(Math.round(box.y + box.height)).toBe(viewport.height);
    // It stays there as the page scrolls.
    await page.mouse.wheel(0, 600);
    await expect.poll(async () => Math.round((await bar.boundingBox())!.y + (await bar.boundingBox())!.height)).toBe(viewport.height);
  } else {
    await expect(bar).toBeHidden();
    const pay = page.getByRole('link', { name: t('product.payNow') });
    const photo = page.getByRole('img', { name: (await page.getByRole('heading', { level: 1 }).textContent())! });
    // Beside the photo: Arabic puts the column on the left, English on the right.
    const [payBox, photoBox] = [(await pay.boundingBox())!, (await photo.boundingBox())!];
    if (lang === 'ar') expect(payBox.x + payBox.width).toBeLessThan(photoBox.x);
    else expect(payBox.x).toBeGreaterThan(photoBox.x + photoBox.width);
  }
});

test("a guest's Pay now goes to sign-in, coming back to this listing", async ({ page, request, lang, open, t }) => {
  const id = await kia(request);
  await open(`/${lang}/listing/${id}`);
  await page.getByRole('link', { name: t('product.payNow') }).click();
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/listing/${id}`)}`);
});

test('signed in, Pay now goes to checkout', async ({ page, request, baseURL, lang, open, t, signIn }) => {
  const id = await kia(request);
  // Not the demo buyer: the other specs sign that one in (10 sign-ins per email in 15 minutes).
  // The last of them: the reserved and sold listings' buyer is the first.
  const someone = await demoAccount(request, [id, RESERVED, SOLD], 'last');
  await signIn(someone);
  // Only a safeguard now: the seed already gives demo accounts the current terms (backend/scripts/seed-terms.ts),
  // but if it didn't, the new-terms prompt (W4.5) would ask before anything else.
  await acceptCurrentTerms(page, baseURL!);
  await open(`/${lang}/listing/${id}`);
  await page.getByRole('link', { name: t('product.payNow') }).click();
  await expect(page).toHaveURL(`/${lang}/checkout/${id}`);
});

test("a guest's Save shows the app's toast and opens sign-in, coming back here", async ({ page, request, lang, open, t }) => {
  const id = await kia(request);
  await open(`/${lang}/listing/${id}`);
  await page.getByRole('button', { name: t('card.save'), exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: t('favorites.signInRequired') })).toBeVisible();
  await expect(page).toHaveURL(`/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/listing/${id}`)}`);
});

// The thumbnails and their arrow keys: ListingPage.test.tsx (no seeded listing has more than one
// photo).

test('the test report opens in a window and closes with Esc', async ({ page, lang, open, t, shot }) => {
  // mobiles-0 carries a shop's test report (the seed).
  await open(`/${lang}/listing/mobiles-0`);
  const card = page.getByRole('button', { name: new RegExp(t('certificate.view')) });
  await card.click();
  const window = page.getByRole('dialog', { name: t('certificate.title') });
  await expect(window).toBeVisible();
  await expect(window.getByText(t('certificate.testedBy').replace('{{shop}}', 'Smart Fix Mobile'))).toBeVisible();
  await shot('W3.4-listing-report');
  await page.keyboard.press('Escape');
  await expect(window).toBeHidden();
  await expect(card).toBeFocused();
});

test('a certified refurbished listing shows the brand’s guarantee', async ({ page, request, lang, open, t, shot }) => {
  const { items } = (await (await request.get(`${API_URL}/listings?refurbished=true&q=Galaxy%20Tab`)).json()) as { items: { id: string; brand: string }[] };
  const tab = items[0] ?? (await (await request.get(`${API_URL}/listings?refurbished=true`)).json()).items[0];
  await open(`/${lang}/listing/${tab.id}`);
  await expect(page.getByRole('heading', { name: t('refurbished.certifiedBy').replace('{{brand}}', tab.brand) })).toBeVisible();
  await expect(page.getByText(t('refurbished.fullyTested'))).toBeVisible();
  await pageShot(page, shot, 'W3.4-listing-refurbished');
});

test('a reserved listing says it is not available, has no buy buttons and stays out of Google', async ({ page, request, lang, open, t }) => {
  const buyer = await demoAccount(request, [RESERVED, SOLD], 'first');
  await reserve(request, RESERVED, buyer);
  await open(`/${lang}/listing/${RESERVED}`);
  await expect(page.getByText(t('listing.reserved'), { exact: true })).toBeVisible();
  await expect(page.getByText(t('listing.unavailable')).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: t('product.payNow') })).toHaveCount(0);
  await expect(page.getByRole('link', { name: t('product.makeOffer') })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('a sold listing says it is not available, has no buy buttons and stays out of Google', async ({ page, request, lang, open, t, shot }) => {
  const buyer = await demoAccount(request, [RESERVED, SOLD], 'first');
  await sell(request, SOLD, buyer);
  await open(`/${lang}/listing/${SOLD}`);
  await expect(page.getByText(t('listing.sold'), { exact: true })).toBeVisible();
  await expect(page.getByText(t('listing.unavailable')).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByRole('link', { name: t('product.payNow') })).toHaveCount(0);
  await expect(page.getByRole('link', { name: t('product.makeOffer') })).toHaveCount(0);
  // In the page: the computer's top bar has its own Chats link.
  await expect(page.getByRole('main').getByRole('link', { name: t('product.chat') })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await pageShot(page, shot, 'W3.4-listing-sold');
});

test('your own listing: Edit instead of buying', async ({ page, request, lang, open, t, signIn }) => {
  const id = await kia(request);
  await signIn(await sellerEmailOf(request, id));
  await open(`/${lang}/listing/${id}`);
  await expect(page.getByRole('link', { name: t('editListing.open') })).toHaveAttribute('href', `/${lang}/listing/${id}/edit`);
  await expect(page.getByRole('link', { name: t('product.payNow') })).toHaveCount(0);
  await expect(page.getByRole('link', { name: t('listing.report') })).toHaveCount(0);
});

test('an unknown id is a real 404 page', async ({ page, lang, t, allowProblem }) => {
  allowProblem(/status of 404/); // the page's own answer, which Chrome prints
  const answer = await page.goto(`/${lang}/listing/no-such-listing`);
  expect(answer?.status()).toBe(404);
  await expect(page.getByText(t('web.notFound'))).toBeVisible();
  await expect(page.getByRole('link', { name: t('web.goHome') })).toHaveAttribute('href', `/${lang}`);
});

test('an auction is W3.5’s page (e2e/auctions.spec.ts), indexed (W3.6)', async ({ page, lang, t }) => {
  const answer = await page.goto(`/${lang}/listing/auction-mobiles`);
  expect(answer?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: t('common.comingSoon') })).toHaveCount(0);
  await expect(page.getByText(t('auctionBidding.currentBid'))).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
});
