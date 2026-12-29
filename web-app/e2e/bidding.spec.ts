// W5.3 (DESIGN.md §6.7) against the real API, with two bidders in two browsers, each a new customer:
// each sees the other's bid live (no reload), and where they stand; a bid that's too low shows the
// app's message and sends nothing; a bid in the last 45 seconds moves the end on both screens, with
// the notice; once it ends the winner reaches checkout, at the winning price. A guest is sent to sign
// in and back; a seller can't bid on their own auction.
import type { Page } from '@playwright/test';
import { NEW_CUSTOMER_PASSWORD, signUpNewCustomer } from './support/accounts';
import { jodText } from './support/auctions';
import { getAuction, listAuction, moveEnd, openLive, ownAuction, secondBidder, START_FILS, steadyAuction, STEP_FILS } from './support/bidding';
import { API_URL, expect, test } from './support/fixtures';

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

test('two bidders: each sees the other’s bid live, too low is refused, a late bid moves the end on both, the winner pays', async ({
  page,
  browser,
  request,
  baseURL,
  lang,
  t,
  shot,
}, testInfo) => {
  test.setTimeout(150_000);
  const { id } = await ownAuction(request, testInfo.project.name);
  // This spec ends its auctions, so the specs that want one that stays (auctions.spec) never take it, though it ends in an hour.
  const listed = await getAuction(request, id);
  expect(() => steadyAuction([listed])).toThrow();
  await signUpNewCustomer(page, baseURL!, 'Lina Bidder');
  const other = await secondBidder(browser, testInfo, baseURL!, 'Omar Bidder');

  const field = (p: Page) => p.getByRole('textbox', { name: t('auctionBidding.yourBidJod') });
  const quick = (p: Page, jod: number) => p.getByRole('group', { name: t('auctionBidding.quickAdd') }).getByRole('button', { name: `+${jod} JOD` });
  const place = (p: Page) => p.getByRole('button', { name: t('auctionBidding.placeBid') });
  const price = (p: Page, fils: number) => expect(p.getByTestId('current-bid')).toHaveText(new RegExp(`^${jodText(fils)}\\s`));
  const amount = (fils: number) => `${jodText(fils)} ${lang === 'ar' ? 'د.أ' : 'JOD'}`;

  await openLive(page, lang, id);
  await openLive(other, lang, id);
  // Both pages stay the same pages (no reload) until the late-bid part opens them again.
  const samePage = (p: Page) => p.evaluate(() => (window as unknown as { __samePage?: boolean }).__samePage);
  for (const p of [page, other]) await p.evaluate(() => Object.assign(window, { __samePage: true }));
  await price(page, START_FILS);

  // Lina: +5 JOD on the current bid, Place Bid.
  await quick(page, 5).click();
  await expect(field(page)).toHaveValue(jodText(START_FILS + 5_000));
  await place(page).click();
  await expect(page.getByTestId('bid-standing')).toHaveText(t('web.bidding.highest'));
  await price(page, 25_000);
  // Omar sees it without reloading: the price, the list, the minimum.
  await price(other, 25_000);
  await expect(other.getByTestId('bid-history').getByRole('listitem').first()).toContainText('Lina');
  await expect(other.getByTestId('bid-standing')).toHaveCount(0);

  // Omar types too little: the app's message on the field, and nothing is sent.
  const minimum = t('auctionBidding.minBidNote').replace('{{amount}}', amount(25_000 + STEP_FILS));
  const posts: string[] = [];
  other.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith(`/listings/${id}/bids`)) posts.push(r.url());
  });
  await field(other).fill(jodText(25_000 + STEP_FILS - 1_000));
  await place(other).click();
  await expect(field(other)).toHaveAttribute('aria-invalid', 'true');
  await expect(field(other)).toHaveAccessibleDescription(minimum);
  expect(posts).toEqual([]);

  // Omar: +10 JOD. Lina is told she has been outbid, live.
  await quick(other, 10).click();
  await place(other).click();
  await expect(other.getByTestId('bid-standing')).toHaveText(t('web.bidding.highest'));
  await price(page, 35_000);
  await expect(page.getByTestId('bid-standing')).toHaveText(t('web.bidding.outbid'));
  await expect(page.getByTestId('bid-history').getByRole('listitem').first()).toContainText('Omar');
  expect(await samePage(page)).toBe(true);
  expect(await samePage(other)).toBe(true);

  // 25 seconds left (the backend's test script), both pages open again. Kept short: while it is the
  // soonest-ending auction, Home and the Auctions page show it first to the specs running beside this one.
  moveEnd(id, 25);
  const before = Date.parse((await getAuction(request, id)).auction.endsAt);
  await Promise.all([openLive(page, lang, id), openLive(other, lang, id)]);
  for (const p of [page, other]) {
    await expect(p.getByTestId('auction-clock')).toHaveAttribute('data-ends-at', String(before));
    await expect(p.getByTestId('late-bid-notice')).toHaveCount(0);
  }

  // Lina bids in the last 45 seconds: the end moves on both screens, with the notice.
  await quick(page, 5).click();
  await place(page).click();
  await expect(page.getByTestId('bid-standing')).toHaveText(t('web.bidding.highest'));
  const after = Date.parse((await getAuction(request, id)).auction.endsAt);
  expect(after).toBeGreaterThan(before);
  for (const p of [page, other]) {
    await expect(p.getByTestId('auction-clock')).toHaveAttribute('data-ends-at', String(after));
    await expect(p.getByTestId('late-bid-notice')).toBeVisible();
  }
  await expect(other.getByTestId('bid-standing')).toHaveText(t('web.bidding.outbid'));
  if (isPhone(page)) await shot('W5.3-auction-bidding');

  // It ends (the script ends it now and closes it, as the server's closing job does): Lina won at 40.
  moveEnd(id);
  await page.reload();
  await expect(page.getByTestId('auction-outcome')).toContainText(t('auctionBidding.won'));
  await price(page, 40_000);
  await expect(place(page)).toHaveCount(0);
  await other.reload();
  await expect(other.getByTestId('auction-outcome')).toHaveText(t('auctionBidding.ended'));
  await expect(other.getByRole('link', { name: t('product.payNow') })).toHaveCount(0);
  if (isPhone(page)) await shot('W5.3-auction-won');

  // The price checkout charges for a won auction is the server's: her win, at 40 JOD.
  const won = (await (await page.request.get(`${API_URL}/me/auctions-won`)).json()) as { id: string; priceFils: number }[];
  expect(won.find(item => item.id === id)?.priceFils).toBe(40_000);
  await page.getByRole('link', { name: t('product.payNow') }).click();
  await expect(page).toHaveURL(`/${lang}/checkout/${id}`);
  await other.context().close();
});

test('a guest is sent to sign in to bid, and back; a seller can’t bid on their own auction', async ({ page, request, baseURL, lang, open, t }, testInfo) => {
  const { id } = await ownAuction(request, `${testInfo.project.name}-guest`);
  await open(`/${lang}/listing/${id}`);
  await expect(page.getByRole('button', { name: t('auctionBidding.placeBid') })).toHaveCount(0);
  const signIn = page.getByRole('link', { name: t('web.bidding.signIn') });
  await expect(signIn).toHaveAttribute('href', `/${lang}/account/sign-in?next=${encodeURIComponent(`/${lang}/listing/${id}`)}`);
  await signIn.click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/account/sign-in\\?next=`));

  // Signed in as a seller with an auction of their own: the app's note, no controls.
  const email = await signUpNewCustomer(page, baseURL!, 'Seller Rana');
  const login = await request.post(`${API_URL}/auth/login`, { data: { email, password: NEW_CUSTOMER_PASSWORD } });
  expect(login.status(), 'the seller’s token').toBe(200);
  const mine = await listAuction(request, ((await login.json()) as { token: string }).token, `${testInfo.project.name}-mine`);
  await open(`/${lang}/listing/${mine}`);
  await expect(page.getByText(t('listing.yours'))).toBeVisible();
  await expect(page.getByRole('button', { name: t('auctionBidding.placeBid') })).toHaveCount(0);
  await expect(page.getByRole('link', { name: t('web.bidding.signIn') })).toHaveCount(0);
});
