// W3.5 (DESIGN.md §6.5, §6.7) against the real API: the Auctions page (sent whole by the server, its
// own search, the auctions-only browser), an auction's public page live without signing in (a bid placed
// through the API shows in the price and the list within 2 seconds, with no reload), the countdown
// saying the auction ended, and the "won, waiting for payment" list for a signed-in customer.
import type { Page } from '@playwright/test';
import { signUpNewCustomer } from './support/accounts';
import { auctionFor, getAuction, jodText, newBidder, placeBid } from './support/auctions';
import { steadyAuction } from './support/bidding';
import { listings } from './support/browse';
import { API_URL, expect, test } from './support/fixtures';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

test('the Auctions page: sent whole, its title with Live, its own search, only auctions', async ({ page, request, lang, open, t, shot }) => {
  const auctions = await listings(request, { format: 'auction', sort: 'ending_soon' });
  // Not the very first: bidding.spec's own auction is that for a few seconds before it closes.
  const steady = steadyAuction(auctions.items as unknown as { id: string; auction: { endsAt: string } }[]);
  const wonAsked: string[] = [];
  page.on('request', r => {
    if (r.url().includes('/me/auctions-won')) wonAsked.push(r.url());
  });

  // The server's own HTML already has the title and the auctions.
  const html = await (await request.get(`/${lang}/auctions`)).text();
  expect(html).toContain(t('screens.auctions'));
  expect(html).toContain(steady.id);

  await open(`/${lang}/auctions`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(t('screens.auctions'));
  await expect(page.getByText(t('auctions.live'), { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByText(t('auctions.tagline'))).toBeVisible();
  // The Saved shortcut is the phone's; a computer's top bar has its own.
  const saved = page.getByRole('main').getByRole('link', { name: t('auctions.savedItems') });
  if (isPhone(page)) await expect(saved).toHaveAttribute('href', `/${lang}/saved`);
  else await expect(saved).toBeHidden();
  // The number of live auctions is the API's. Another spec may start an auction mid-run (W6.1's sell
  // form), so read both again until they agree at one moment.
  await expect(async () => {
    const { total } = await listings(request, { format: 'auction' });
    await open(`/${lang}/auctions`);
    const count = t(total === 1 ? 'browse.liveAuctionsOne' : 'browse.liveAuctionsMany').replace('{{count}}', String(total));
    await expect(page.getByText(count, { exact: true }).filter({ visible: true })).toHaveCount(1, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  // Auctions only: no format tabs, no Refurbished switch; the cards open the auctions.
  await expect(page.getByRole('group', { name: t('browse.listingFormat') })).toHaveCount(0);
  await expect(page.getByRole('switch', { name: new RegExp(t('browse.refurbished')) })).toHaveCount(0);
  await expect(page.locator(`a[href="/${lang}/listing/${steady.id}"]`).first()).toBeVisible();
  // A guest has no wins to ask for.
  expect(wonAsked).toEqual([]);
  await shot('W3.5-auctions');

  if (isPhone(page)) {
    await page.getByRole('button', { name: t('browse.filters') }).click();
    await expect(page.getByRole('dialog', { name: t('filters.title') })).toBeVisible();
    await shot('W3.5-auctions-filter');
    await page.keyboard.press('Escape');
  } else {
    await expect(page.getByRole('complementary', { name: t('filters.title') })).toBeVisible();
  }

  // Its own search puts what's typed in the address, and the results follow.
  const field = page.getByRole('searchbox', { name: t('browse.searchAuctions') });
  await expect(field).toHaveAttribute('placeholder', t('browse.findNextBid'));
  const first = steady;
  const word = (await getAuction(request, first.id)).title[lang].split(' ')[0]!;
  await field.fill(word);
  await expect(page).toHaveURL(new RegExp(`/${lang}/auctions\\?q=${encodeURIComponent(word).replace(/%20/g, '\\+')}`));
  await expect(page.locator(`a[href="/${lang}/listing/${first.id}"]`).first()).toBeVisible();
});

test('a bid placed through the API shows on the open auction page within 2 seconds, with no reload', async ({ page, request, lang, open, t, shot }, testInfo) => {
  const id = auctionFor(testInfo);
  const before = await getAuction(request, id);
  const token = await newBidder(request, 'Rami T');

  // The auction's socket opens once the page has started; its first catch-up says it's up.
  const socket = page.waitForEvent('websocket', ws => ws.url().endsWith(`/listings/${id}/live`));
  const caughtUp = page.waitForResponse(r => r.url() === `${API_URL}/listings/${id}/bids` && r.ok());
  await open(`/${lang}/listing/${id}`);
  await socket;
  await caughtUp;

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(before.title[lang]);
  const price = page.getByTestId('current-bid');
  await expect(price).toHaveText(new RegExp(`^${jodText(before.priceFils)}\\s`));
  await expect(page.getByTestId('bid-count')).toHaveText(t('card.bids').replace('{{count}}', String(before.auction.bidCount)));
  // No bid buttons: placing bids is W5.3's.
  await expect(page.getByRole('button', { name: t('auctionBidding.placeBid') })).toHaveCount(0);
  if (isPhone(page)) await shot('W3.5-auction');

  await page.evaluate(() => Object.assign(window, { __samePage: true }));
  // One 2-second budget for the price and the list together, from the moment the bid is sent.
  const sent = Date.now();
  const amount = await placeBid(request, token, id);
  const left = () => Math.max(1, sent + 2_000 - Date.now());
  await expect(price).toHaveText(new RegExp(`^${jodText(amount)}\\s`), { timeout: left() });
  await expect(page.getByTestId('bid-history').getByRole('listitem').first()).toContainText(jodText(amount), { timeout: left() });
  await expect(page.getByTestId('bid-history').getByRole('listitem').first()).toContainText('Rami');
  await expect(page.getByTestId('bid-count')).toHaveText(t('card.bids').replace('{{count}}', String(before.auction.bidCount + 1)));
  testInfo.annotations.push({ type: 'arrived after', description: `${Date.now() - sent} ms` });
  expect(await page.evaluate(() => (window as unknown as { __samePage?: boolean }).__samePage)).toBe(true);
});

test('at the end, the countdown says the auction ended', async ({ page, request, lang, open, t }, testInfo) => {
  const id = auctionFor(testInfo);
  const { auction } = await getAuction(request, id);
  // The browser's clock, not the auction: the other specs keep their auctions.
  await page.clock.install();
  await open(`/${lang}/listing/${id}`);
  const clock = page.getByTestId('auction-clock');
  await expect(clock).toContainText(t('time.left').replace('{{time}}', '').trim());
  await expect(page.getByText(t('auctionBidding.extensionNote'))).toBeVisible();

  await page.clock.fastForward(Date.parse(auction.endsAt) - Date.now() + 2_000);
  await expect(clock).toHaveText(t('time.ended'));
  await expect(page.getByText(t('auctionBidding.ended'))).toBeVisible();
  await expect(page.getByText(t('auctionBidding.extensionNote'))).toHaveCount(0);
});

test('signed in, the auctions won and waiting for payment are at the top, each with Pay', async ({ page, request, baseURL, lang, open, t }) => {
  await signUpNewCustomer(page, baseURL!, 'Won Check');
  // A new customer has won nothing: the API's answer for one who has (the win itself needs an auction
  // to close, which W5.3's spec does through bidding).
  const won = await (await request.get(`${API_URL}/listings/auction-electronics`)).json();
  let asked = false;
  await page.route(`${API_URL}/me/auctions-won`, route => {
    asked = true;
    return route.fulfill({ json: [won] });
  });
  await open(`/${lang}/auctions`);
  const wins = page.getByRole('region', { name: t('web.auctions.won') });
  await expect(wins.getByText(t('auctionBidding.wonBanner'))).toBeVisible();
  await expect(wins.getByText(won.title[lang])).toBeVisible();
  await expect(wins.getByRole('link', { name: `${t('product.payNow')}: ${won.title[lang]}` })).toHaveAttribute('href', `/${lang}/checkout/auction-electronics`);
  expect(asked).toBe(true);
});
