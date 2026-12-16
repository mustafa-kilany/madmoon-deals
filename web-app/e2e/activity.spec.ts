// The top bar's "My activity" menu (the owner, 2026-12-16): it opens when the pointer rests on it, shows
// the live auctions the person bids on (highest or outbid) with the quick links, offers a guest sign-in
// without asking for anything private, and Esc closes it. A computer's top bar only.
import { API_URL, expect, test } from './support/fixtures';
import { signUpNewCustomer } from './support/accounts';
import { getAuction, newBidder, placeBid } from './support/auctions';
import { isPhone } from './support/courier';

/** An auction of each computer view's own, that no other spec bids on. */
const AUCTION_FOR: Record<string, string> = { 'computer-ar': 'auction-pets', 'computer-en': 'auction-tools' };

test.beforeEach(({ page }) => {
  test.skip(isPhone(page), 'the top bar is a computer’s');
});

test('a guest: the menu offers sign-in and asks for nothing private', async ({ page, lang, open, t }) => {
  const privateReads: string[] = [];
  page.on('request', request => {
    if (/\/v1\/me\//.test(request.url())) privateReads.push(request.url());
  });
  await open(`/${lang}`);
  await page.getByRole('button', { name: t('web.frame.myActivity') }).hover();
  const menu = page.getByRole('region', { name: t('web.frame.myActivity') });
  await expect(menu.getByText(t('web.frame.activitySignIn'))).toBeVisible();
  await expect(menu.getByRole('link', { name: t('sidebar.signIn') })).toHaveAttribute('href', `/${lang}/account/sign-in?next=%2F${lang}`);
  expect(privateReads.filter(url => url.includes('/me/bids') || url.includes('/me/listings'))).toEqual([]);
});

test('a bidder sees their auction, highest then outbid, and Esc closes the menu', async ({ page, request, lang, open, t, baseURL }, testInfo) => {
  const id = AUCTION_FOR[testInfo.project.name]!;
  await signUpNewCustomer(page, baseURL!, 'Activity Bidder');
  const { title, priceFils, auction } = await getAuction(page.request, id);
  const headers = { Origin: new URL(baseURL!).origin, 'X-Requested-With': 'madmoon-web' };
  const placed = await page.request.post(`${API_URL}/listings/${id}/bids`, { headers, data: { amountFils: priceFils + auction.incrementFils } });
  expect(placed.status(), 'the bid').toBe(201);

  await open(`/${lang}`);
  const button = page.getByRole('button', { name: t('web.frame.myActivity') });
  const menu = page.getByRole('region', { name: t('web.frame.myActivity') });
  await button.hover();
  const row = menu.getByRole('link', { name: new RegExp(title[lang]) });
  await expect(row).toHaveAttribute('href', `/${lang}/listing/${id}`);
  await expect(row.getByText(t('web.frame.leading'), { exact: true })).toBeVisible();
  for (const link of ['sidebar.myPurchases', 'sidebar.mySales', 'sidebar.savedItems', 'tabs.chats', 'sidebar.settings']) {
    await expect(menu.getByRole('link', { name: t(link) })).toBeVisible();
  }

  // Esc closes it and gives the focus back to the button.
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(button).toBeFocused();

  // Someone outbids them: opening the menu again asks again.
  // (Their own request context: the page's carries the first bidder's cookie.)
  await placeBid(request, await newBidder(request, 'Outbidder'), id);
  await button.click();
  await expect(menu.getByRole('link', { name: new RegExp(title[lang]) }).getByText(t('web.frame.outbid'), { exact: true })).toBeVisible();
});
